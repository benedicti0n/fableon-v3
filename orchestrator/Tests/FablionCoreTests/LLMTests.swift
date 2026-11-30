import Testing
import Foundation
@testable import FablionCore

final class MockTransport: HTTPTransport, @unchecked Sendable {
    var queue: [(Int, String)]
    var calls = 0
    init(_ queue: [(Int, String)]) { self.queue = queue }
    func send(_ request: URLRequest) async throws -> (Data, HTTPURLResponse) {
        calls += 1
        let (status, body) = queue.isEmpty ? (500, "{}") : queue.removeFirst()
        return (Data(body.utf8), HTTPURLResponse(url: request.url!, statusCode: status, httpVersion: nil, headerFields: nil)!)
    }
}

private func fixture(profile: String = "default") throws -> (Paths, URL, ModelsConfig, ProfileDoc) {
    let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try FileManager.default.createDirectory(at: root.appendingPathComponent("config/profiles"), withIntermediateDirectories: true)
    try FileManager.default.createDirectory(at: root.appendingPathComponent("projects/test/llm"), withIntermediateDirectories: true)
    let route = Route(provider: nil, model: "cheap", temperature: 0.2, maxTokens: 100, jsonMode: true)
    let prof = ProfileDoc(version: 1, name: profile, routes: ["topics": route])
    try JSONEncoder().encode(prof).write(to: root.appendingPathComponent("config/profiles/\(profile).json"))
    let cfg = ModelsConfig(version: 1, providers: ["mock": ProviderInfo(kind: "openai-compatible", baseURL: "https://mock.local/v1", keyID: "mock")],
                           models: ["cheap": ModelInfo(provider: "mock", context: 128000, vision: false, jsonSchema: true, promptCaching: true, thinking: false,
                                                       price: ModelPrice(in: 1, out: 2))],
                           routes: [:], defaultProfile: profile,
                           search: SearchInfo(kind: "tavily", keyID: "tavily", baseURL: "https://api.tavily.com"))
    return (Paths(repoRoot: root), root.appendingPathComponent("projects/test"), cfg, prof)
}

private func response(_ text: String, tokens: (Int, Int) = (1000, 500)) -> String {
    let escaped = text.replacingOccurrences(of: "\"", with: "\\\"").replacingOccurrences(of: "\n", with: "\\n")
    return "{\"choices\":[{\"message\":{\"content\":\"\(escaped)\"}}],\"usage\":{\"prompt_tokens\":\(tokens.0),\"completion_tokens\":\(tokens.1)}}"
}

@Test func gatewayRepairsInvalidJSON() async throws {
    setenv("FABLION_MOCK_KEY", "test-key", 1)
    let (paths, project, cfg, _) = try fixture()
    let transport = MockTransport([(200, response("not json")), (200, response("{\"ok\":true}"))])
    let gw = try LLMGateway(paths: paths, projectRoot: project, config: cfg, profile: "default", transport: transport,
                            validate: { json, _ in json.contains("\"ok\"") ? [] : ["missing ok"] })
    let r = try await gw.completeJSON(task: "topics", messages: [LLMMessage(role: "user", text: "hi")], schema: "x")
    #expect(r.text == "{\"ok\":true}")
    #expect(r.usage.repairs == 1)
    #expect(transport.calls == 2)
}

@Test func gatewayRetries5xxAndComputesCost() async throws {
    setenv("FABLION_MOCK_KEY", "test-key", 1)
    let (paths, project, cfg, _) = try fixture()
    let transport = MockTransport([(500, "boom"), (200, response("{\"ok\":true}"))])
    let gw = try LLMGateway(paths: paths, projectRoot: project, config: cfg, profile: "default", transport: transport)
    let r = try await gw.complete(task: "topics", messages: [LLMMessage(role: "user", text: "hi")])
    #expect(transport.calls == 2)
    #expect(r.usage.retries == 1)
    #expect(abs(r.usage.costUSD - (1000.0 / 1_000_000 * 1 + 500.0 / 1_000_000 * 2)) < 1e-12)
}

@Test func gatewayCacheHitsWithoutCallingProvider() async throws {
    setenv("FABLION_MOCK_KEY", "test-key", 1)
    let (paths, project, cfg, _) = try fixture()
    let transport = MockTransport([(200, response("{\"ok\":true}"))])
    let gw = try LLMGateway(paths: paths, projectRoot: project, config: cfg, profile: "default", transport: transport)
    let a = try await gw.complete(task: "topics", messages: [LLMMessage(role: "user", text: "hi")])
    let b = try await gw.complete(task: "topics", messages: [LLMMessage(role: "user", text: "hi")])
    #expect(transport.calls == 1)
    #expect(a.text == b.text)
    #expect(b.usage.cached)
    #expect(b.usage.costUSD == 0)
}

@Test func gatewayLogsNoAuthorizationHeader() async throws {
    setenv("FABLION_MOCK_KEY", "test-key", 1)
    let (paths, project, cfg, _) = try fixture()
    let transport = MockTransport([(200, response("ok"))])
    let gw = try LLMGateway(paths: paths, projectRoot: project, config: cfg, profile: "default", transport: transport)
    _ = try await gw.complete(task: "topics", messages: [LLMMessage(role: "user", text: "hi")])
    let dir = project.appendingPathComponent("llm/requests")
    let files = try FileManager.default.contentsOfDirectory(atPath: dir.path)
    let text = try String(contentsOf: dir.appendingPathComponent(files[0]), encoding: .utf8)
    #expect(!text.contains("super-secret-value"))
    #expect(!text.lowercased().contains("authorization"))
}

@Test func gatewayFallsBackOnEmptyContent() async throws {
    setenv("FABLION_MOCK_KEY", "test-key", 1)
    var (paths, project, cfg, prof) = try fixture()
    cfg.models["backup"] = ModelInfo(provider: "mock", context: 128000, vision: false, jsonSchema: true,
                                     promptCaching: false, thinking: false, price: ModelPrice(in: 3, out: 4))
    prof.routes["topics"]?.fallbacks = ["backup"]
    try JSONEncoder().encode(prof).write(to: paths.repoRoot.appendingPathComponent("config/profiles/default.json"))
    let empty = "{\"choices\":[{\"finish_reason\":\"length\",\"message\":{\"content\":\"\",\"reasoning_content\":\"thinking\"}}],\"usage\":{\"prompt_tokens\":10,\"completion_tokens\":5}}"
    let transport = MockTransport([(200, empty), (200, response("{\"ok\":true}"))])
    let gw = try LLMGateway(paths: paths, projectRoot: project, config: cfg, profile: "default", transport: transport)
    let r = try await gw.complete(task: "topics", messages: [LLMMessage(role: "user", text: "hi")])
    #expect(transport.calls == 2)
    #expect(r.text == "{\"ok\":true}")
    #expect(r.usage.model == "backup")
    #expect(r.usage.fallbackFrom == "cheap")
    #expect(abs(r.usage.costUSD - (1000.0 / 1_000_000 * 3 + 500.0 / 1_000_000 * 4)) < 1e-12)
}

@Test func modelPricesAreSourced() throws {
    let paths = try Paths.detect()
    let cfg = try ModelRouting.loadConfig(paths)
    for (name, m) in cfg.models {
        #expect(m.price.in > 0, "\(name) input price")
        #expect(m.price.out > 0, "\(name) output price")
        let src = try #require(m.priceSource, "\(name) price_source")
        #expect(src.url.hasPrefix("https://"), "\(name) price_source url")
        #expect(src.date.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) != nil, "\(name) price_source date")
    }
}
@Test func usageDecodesSnakeCaseKeys() throws {
    let json = """
    [{"task":"script","provider":"google","model":"gemini-3.6-flash","profile":"balanced",
      "prompt_template_hash":"abc","tokens_in":10,"tokens_out":20,"cached_tokens":0,
      "cost_usd":0.001,"repairs":0,"retries":0,"latency_s":1.5,"cached":false}]
    """
    let list = try JSONDecoder().decode([LLMUsage].self, from: Data(json.utf8))
    #expect(list.count == 1)
    #expect(list[0].latencyS == 1.5)
    #expect(list[0].tokensIn == 10)
}

@Test func providerGuardRefusesGeminiBeforeNetwork() async throws {
    setenv("FABLION_MOCK_KEY", "test-key", 1)
    var (paths, project, cfg, _) = try fixture()
    cfg.models["cheap"]?.provider = "google"
    cfg.providers["google"] = ProviderInfo(kind: "openai-compatible", baseURL: "https://mock.local/v1", keyID: "mock")
    let transport = MockTransport([])
    let gw = try LLMGateway(paths: paths, projectRoot: project, config: cfg, profile: "default", transport: transport, allowProviders: ["deepseek"])
    do {
        _ = try await gw.complete(task: "topics", messages: [LLMMessage(role: "user", text: "hi")])
        Issue.record("expected providerNotAllowed")
    } catch let e as LLMError {
        #expect(e.description.contains("providerNotAllowed"))
    }
    #expect(transport.calls == 0)
}

@Test func providerGuardAllowsDeepSeek() async throws {
    setenv("FABLION_MOCK_KEY", "test-key", 1)
    var (paths, project, cfg, _) = try fixture()
    cfg.models["cheap"]?.provider = "deepseek"
    cfg.providers["deepseek"] = ProviderInfo(kind: "openai-compatible", baseURL: "https://mock.local/v1", keyID: "mock")
    let transport = MockTransport([(200, response("{\"ok\":true}"))])
    let gw = try LLMGateway(paths: paths, projectRoot: project, config: cfg, profile: "default", transport: transport, allowProviders: ["deepseek"])
    let r = try await gw.complete(task: "topics", messages: [LLMMessage(role: "user", text: "hi")])
    #expect(r.text == "{\"ok\":true}")
    #expect(transport.calls <= 4) // primary retries; the google fallback must never be called; the google fallback must never be called
}

@Test func providerGuardRefusesForbiddenFallbackAfterPrimaryFailure() async throws {
    setenv("FABLION_MOCK_KEY", "test-key", 1)
    var (paths, project, cfg, prof) = try fixture()
    cfg.models["cheap"]?.provider = "deepseek"
    cfg.providers["deepseek"] = ProviderInfo(kind: "openai-compatible", baseURL: "https://mock.local/v1", keyID: "mock")
    cfg.models["backup"] = ModelInfo(provider: "google", context: 128000, vision: false, jsonSchema: true,
                                     promptCaching: false, thinking: false, price: ModelPrice(in: 3, out: 4))
    cfg.providers["google"] = ProviderInfo(kind: "openai-compatible", baseURL: "https://mock.local/v1", keyID: "mock")
    prof.routes["topics"]?.fallbacks = ["backup"]
    try JSONEncoder().encode(prof).write(to: paths.repoRoot.appendingPathComponent("config/profiles/default.json"))
    let transport = MockTransport(Array(repeating: (500, "boom"), count: 5))
    let gw = try LLMGateway(paths: paths, projectRoot: project, config: cfg, profile: "default", transport: transport, allowProviders: ["deepseek"])
    do {
        _ = try await gw.complete(task: "topics", messages: [LLMMessage(role: "user", text: "hi")])
        Issue.record("expected providerNotAllowed for fallback")
    } catch let e as LLMError {
        #expect(e.description.contains("providerNotAllowed"))
        #expect(e.description.contains("google"))
    }
    #expect(transport.calls <= 4) // primary retries; the google fallback must never be called; the google fallback must never be called
}
