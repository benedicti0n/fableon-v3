import Foundation
import CryptoKit

public struct LLMMessage: Codable, Sendable {
    public var role: String // system | user | assistant
    public var text: String
    public var imagePNG: Data?
    public init(role: String, text: String, imagePNG: Data? = nil) { self.role = role; self.text = text; self.imagePNG = imagePNG }
}

public struct LLMUsage: Codable, Sendable {
    public var task: String
    public var provider: String
    public var model: String
    public var profile: String
    public var promptTemplateHash: String
    public var tokensIn: Int
    public var tokensOut: Int
    public var cachedTokens: Int
    public var costUSD: Double
    public var repairs: Int
    public var retries: Int
    public var latencyS: Double
    public var cached: Bool
    enum CodingKeys: String, CodingKey {
        case task, provider, model, profile, repairs, retries, latencyS, cached
        case promptTemplateHash = "prompt_template_hash"
        case tokensIn = "tokens_in"
        case tokensOut = "tokens_out"
        case cachedTokens = "cached_tokens"
        case costUSD = "cost_usd"
    }
}

public struct LLMResult: Sendable {
    public var text: String
    public var usage: LLMUsage
}

public protocol HTTPTransport: Sendable {
    func send(_ request: URLRequest) async throws -> (Data, HTTPURLResponse)
}

public struct URLSessionTransport: HTTPTransport {
    public init() {}
    public func send(_ request: URLRequest) async throws -> (Data, HTTPURLResponse) {
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw LLMError.transport("not HTTP") }
        return (data, http)
    }
}

public enum LLMError: Error, CustomStringConvertible {
    case missingKey(String)
    case transport(String)
    case http(Int, String)
    case badResponse(String)
    case invalidJSON(String)
    case validation(String)
    public var description: String {
        switch self {
        case .missingKey(let k): return "missing key \(k)"
        case .transport(let m): return "transport: \(m)"
        case .http(let s, let b): return "HTTP \(s): \(b.prefix(300))"
        case .badResponse(let m): return "bad response: \(m)"
        case .invalidJSON(let m): return "invalid JSON: \(m)"
        case .validation(let m): return "validation: \(m)"
        }
    }
}

public final class LLMGateway {
    let paths: Paths
    let projectRoot: URL
    let config: ModelsConfig
    let profile: String
    let transport: HTTPTransport
    let validate: (String, String) -> [String]
    let root: URL

    public init(paths: Paths, projectRoot: URL, config: ModelsConfig? = nil, profile: String? = nil,
                transport: HTTPTransport = URLSessionTransport(),
                validate: ((String, String) -> [String])? = nil) throws {
        self.paths = paths
        self.projectRoot = projectRoot
        self.config = try config ?? ModelRouting.loadConfig(paths)
        let project = try? Project.load(projectRoot)
        self.profile = profile ?? project?.aiProfile ?? self.config.defaultProfile
        self.transport = transport
        self.root = projectRoot.appendingPathComponent("llm")
        self.validate = validate ?? LLMGateway.ajvValidate(paths: paths)
        try FileManager.default.createDirectory(at: root.appendingPathComponent("cache"), withIntermediateDirectories: true)
    }

    public static func ajvValidate(paths: Paths) -> (String, String) -> [String] {
        { json, schema in
            let p = Process()
            p.executableURL = URL(fileURLWithPath: "/usr/bin/env")
            p.arguments = ["node", "engine/scripts/validate.mjs", "--schema", schema]
            p.currentDirectoryURL = paths.repoRoot
            let inPipe = Pipe(), outPipe = Pipe()
            p.standardInput = inPipe; p.standardOutput = outPipe; p.standardError = outPipe
            do { try p.run() } catch { return ["validator failed to start"] }
            inPipe.fileHandleForWriting.write(Data(json.utf8))
            try? inPipe.fileHandleForWriting.close()
            let data = outPipe.fileHandleForReading.readDataToEndOfFile()
            p.waitUntilExit()
            if p.terminationStatus == 0 { return [] }
            return String(data: data, encoding: .utf8)?.split(separator: "\n").map(String.init) ?? ["invalid"]
        }
    }

    public func complete(task: String, messages: [LLMMessage], templateHash: String = "") async throws -> LLMResult {
        let route = try ModelRouting.resolve(task, profile: profile, paths: paths, config: config)
        guard let provider = config.providers[route.provider ?? ""] else { throw LLMError.badResponse("provider missing") }
        guard let model = config.models[route.model] else { throw LLMError.badResponse("model missing") }
        guard let key = Secrets.get(provider.keyID), !key.isEmpty else { throw LLMError.missingKey(provider.keyID) }
        let cacheKey = Self.hash(([provider.keyID, route.model, String(route.temperature), String(route.maxTokens)]
                                  + messages.map { "\($0.role):\($0.text)" }).joined(separator: "\n"))
        let cacheURL = root.appendingPathComponent("cache/\(cacheKey).json")
        let t0 = Date()
        var retries = 0
        if let data = try? Data(contentsOf: cacheURL),
           let obj = try? JSONDecoder().decode([String: JSONValue].self, from: data),
           let tv = obj["text"], case .string(let text) = tv {
            let usage = LLMUsage(task: task, provider: provider.keyID, model: route.model, profile: profile, promptTemplateHash: templateHash,
                                 tokensIn: 0, tokensOut: 0, cachedTokens: 0, costUSD: 0, repairs: 0, retries: 0,
                                 latencyS: Date().timeIntervalSince(t0), cached: true)
            return LLMResult(text: text, usage: usage)
        }
        var attempt = 0
        while true {
            attempt += 1
            do {
                let raw = try await call(provider: provider, route: route, key: key, messages: messages)
                let cost = model.priceUnknown == true ? 0 : Double(raw.0) / 1_000_000 * model.price.in + Double(raw.1) / 1_000_000 * model.price.out
                let usage = LLMUsage(task: task, provider: provider.keyID, model: route.model, profile: profile, promptTemplateHash: templateHash,
                                     tokensIn: raw.0, tokensOut: raw.1, cachedTokens: raw.2, costUSD: cost, repairs: 0, retries: retries,
                                     latencyS: Date().timeIntervalSince(t0), cached: false)
                try writeCache(cacheURL, text: raw.3)
                try log(task: task, route: route, provider: provider, messages: messages, out: raw.3, usage: usage)
                return LLMResult(text: raw.3, usage: usage)
            } catch let LLMError.http(status, body) where (status == 429 || status >= 500) && attempt < 4 {
                retries += 1
                try? await Task.sleep(nanoseconds: UInt64(250_000_000 * (1 << (attempt - 1))))
                _ = body
                continue
            } catch {
                throw error
            }
        }
    }

    /// Call, extract JSON, validate, and repair up to `maxRepairs` times.
    public func completeJSON(task: String, messages: [LLMMessage], schema: String, templateHash: String = "", maxRepairs: Int = 3) async throws -> LLMResult {
        var msgs = messages
        var repairs = 0
        while true {
            var result = try await complete(task: task, messages: msgs, templateHash: templateHash)
            let text = result.text
            guard let json = Self.extractJSON(text) else {
                if repairs >= maxRepairs { throw LLMError.invalidJSON("no JSON object after \(repairs) repairs") }
                repairs += 1
                msgs.append(LLMMessage(role: "assistant", text: text))
                msgs.append(LLMMessage(role: "user", text: "Return ONLY a valid JSON object. No prose, no fences."))
                continue
            }
            let errs = validate(json, schema)
            if errs.isEmpty {
                result.text = json
                result.usage.repairs = repairs
                return result
            }
            if repairs >= maxRepairs { throw LLMError.validation(errs.joined(separator: "; ")) }
            repairs += 1
            msgs.append(LLMMessage(role: "assistant", text: text))
            msgs.append(LLMMessage(role: "user", text: "The JSON failed validation:\n\(errs.joined(separator: "\n"))\nReturn ONLY the corrected JSON object."))
        }
    }

    private func call(provider: ProviderInfo, route: Route, key: String, messages: [LLMMessage]) async throws -> (Int, Int, Int, String) {
        switch provider.kind {
        case "openai-compatible":
            return try await callOpenAI(provider: provider, route: route, key: key, messages: messages)
        case "google":
            return try await callGoogle(provider: provider, route: route, key: key, messages: messages)
        case "anthropic":
            return try await callAnthropic(provider: provider, route: route, key: key, messages: messages)
        default:
            throw LLMError.badResponse("unsupported provider kind \(provider.kind)")
        }
    }

    private func callOpenAI(provider: ProviderInfo, route: Route, key: String, messages: [LLMMessage]) async throws -> (Int, Int, Int, String) {
        let newer = route.model.hasPrefix("gpt-5") || route.model.hasPrefix("o1") || route.model.hasPrefix("o3")
        var body: [String: Any] = [
            "model": route.model,
            newer ? "max_completion_tokens" : "max_tokens": route.maxTokens,
            "messages": messages.map { m -> [String: Any] in
                if let img = m.imagePNG, m.role == "user" {
                    return ["role": m.role, "content": [["type": "text", "text": m.text],
                            ["type": "image_url", "image_url": ["url": "data:image/png;base64,\(img.base64EncodedString())"]]]]
                }
                return ["role": m.role, "content": m.text]
            },
        ]
        if !newer { body["temperature"] = route.temperature }
        if route.jsonMode { body["response_format"] = ["type": "json_object"] }
        var req = URLRequest(url: URL(string: provider.baseURL.trimmingCharacters(in: CharacterSet(charactersIn: "/")) + "/chat/completions")!)
        req.httpMethod = "POST"; req.setValue("Bearer \(key)", forHTTPHeaderField: "Authorization")
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (data, http) = try await transport.send(req)
        guard (200..<300).contains(http.statusCode) else { throw LLMError.http(http.statusCode, String(data: data, encoding: .utf8) ?? "") }
        guard let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let choices = obj["choices"] as? [[String: Any]], let msg = choices.first?["message"] as? [String: Any],
              let text = msg["content"] as? String else { throw LLMError.badResponse(String(data: data, encoding: .utf8) ?? "") }
        let usage = obj["usage"] as? [String: Any]
        return (usage?["prompt_tokens"] as? Int ?? 0, usage?["completion_tokens"] as? Int ?? 0,
                (usage?["prompt_tokens_details"] as? [String: Any])?["cached_tokens"] as? Int ?? 0, text)
    }

    private func callAnthropic(provider: ProviderInfo, route: Route, key: String, messages: [LLMMessage]) async throws -> (Int, Int, Int, String) {
        let system = messages.filter { $0.role == "system" }.map(\.text).joined(separator: "\n")
        var req = URLRequest(url: URL(string: provider.baseURL.trimmingCharacters(in: CharacterSet(charactersIn: "/")) + "/v1/messages")!)
        req.httpMethod = "POST"; req.setValue(key, forHTTPHeaderField: "x-api-key")
        req.setValue("2023-06-01", forHTTPHeaderField: "anthropic-version")
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        let body: [String: Any] = ["model": route.model, "max_tokens": route.maxTokens, "temperature": route.temperature,
            "system": system, "messages": messages.filter { $0.role != "system" }.map { ["role": $0.role, "content": $0.text] }]
        req.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (data, http) = try await transport.send(req)
        guard (200..<300).contains(http.statusCode) else { throw LLMError.http(http.statusCode, String(data: data, encoding: .utf8) ?? "") }
        guard let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let content = obj["content"] as? [[String: Any]], let text = content.first?["text"] as? String else { throw LLMError.badResponse(String(data: data, encoding: .utf8) ?? "") }
        let usage = obj["usage"] as? [String: Any]
        return (usage?["input_tokens"] as? Int ?? 0, usage?["output_tokens"] as? Int ?? 0, 0, text)
    }

    private func callGoogle(provider: ProviderInfo, route: Route, key: String, messages: [LLMMessage]) async throws -> (Int, Int, Int, String) {
        let base = provider.baseURL.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        var comps = URLComponents(string: "\(base)/models/\(route.model):generateContent")!
        comps.queryItems = [URLQueryItem(name: "key", value: key)]
        var req = URLRequest(url: comps.url!)
        req.httpMethod = "POST"; req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        let system = messages.filter { $0.role == "system" }.map(\.text).joined(separator: "\n")
        let contents = messages.filter { $0.role != "system" }.map { m -> [String: Any] in
            var parts: [[String: Any]] = [["text": m.text]]
            if let img = m.imagePNG { parts.append(["inline_data": ["mime_type": "image/png", "data": img.base64EncodedString()]]) }
            return ["role": m.role == "assistant" ? "model" : "user", "parts": parts]
        }
        var gen: [String: Any] = ["temperature": route.temperature, "maxOutputTokens": route.maxTokens]
        if route.jsonMode { gen["responseMimeType"] = "application/json" }
        let body: [String: Any] = ["contents": contents, "systemInstruction": ["parts": [["text": system]]], "generationConfig": gen]
        req.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (data, http) = try await transport.send(req)
        guard (200..<300).contains(http.statusCode) else { throw LLMError.http(http.statusCode, String(data: data, encoding: .utf8) ?? "") }
        guard let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let cands = obj["candidates"] as? [[String: Any]],
              let content = cands.first?["content"] as? [String: Any],
              let parts = content["parts"] as? [[String: Any]] else { throw LLMError.badResponse(String(data: data, encoding: .utf8) ?? "") }
        let text = parts.compactMap({ $0["text"] as? String }).joined()
        guard !text.isEmpty else { throw LLMError.badResponse(String(data: data, encoding: .utf8) ?? "") }
        let usage = obj["usageMetadata"] as? [String: Any]
        return (usage?["promptTokenCount"] as? Int ?? 0, usage?["candidatesTokenCount"] as? Int ?? 0, usage?["cachedContentTokenCount"] as? Int ?? 0, text)
    }

    private func writeCache(_ url: URL, text: String) throws {
        let obj: [String: JSONValue] = ["text": .string(text)]
        try JSONEncoder().encode(obj).write(to: url, options: .atomic)
    }

    private func log(task: String, route: Route, provider: ProviderInfo, messages: [LLMMessage], out: String, usage: LLMUsage) throws {
        let dir = root.appendingPathComponent("requests")
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let name = "\(Int(Date().timeIntervalSince1970))-\(task).json"
        let body: [String: JSONValue] = [
            "task": .string(task), "provider": .string(provider.keyID), "model": .string(route.model),
            "messages": .array(messages.map { .object(["role": .string($0.role), "text": .string($0.text)]) }),
            "response": .string(out), "usage": .object(["tokens_in": .int(usage.tokensIn), "tokens_out": .int(usage.tokensOut), "cost_usd": .double(usage.costUSD)]),
        ]
        try JSONEncoder().encode(body).write(to: dir.appendingPathComponent(name), options: .atomic)
        let usageURL = root.appendingPathComponent("usage.json")
        var list: [JSONValue] = []
        if let data = try? Data(contentsOf: usageURL), let arr = try? JSONDecoder().decode([JSONValue].self, from: data) { list = arr }
        list.append(.object([
            "task": .string(task), "provider": .string(provider.keyID), "model": .string(route.model), "profile": .string(profile),
            "prompt_template_hash": .string(usage.promptTemplateHash), "tokens_in": .int(usage.tokensIn), "tokens_out": .int(usage.tokensOut),
            "cached_tokens": .int(usage.cachedTokens), "cost_usd": .double(usage.costUSD), "repairs": .int(usage.repairs),
            "retries": .int(usage.retries), "latency_s": .double(usage.latencyS), "cached": .bool(usage.cached),
        ]))
        try JSONEncoder().encode(list).write(to: usageURL, options: .atomic)
    }

    public static func extractJSON(_ text: String) -> String? {
        let t = text.trimmingCharacters(in: .whitespacesAndNewlines)
        var candidates: [(String.Index, String.Index)] = []
        if let a = t.firstIndex(of: "{"), let b = t.lastIndex(of: "}"), a < b { candidates.append((a, b)) }
        if let a = t.firstIndex(of: "["), let b = t.lastIndex(of: "]"), a < b { candidates.append((a, b)) }
        guard let best = candidates.min(by: { $0.0 < $1.0 }) else { return nil }
        return String(t[best.0...best.1])
    }

    public static func hash(_ s: String) -> String {
        SHA256.hash(data: Data(s.utf8)).map { String(format: "%02x", $0) }.joined()
    }
}
