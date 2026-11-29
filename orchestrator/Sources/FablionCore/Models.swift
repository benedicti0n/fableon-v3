import Foundation

public struct ModelPrice: Codable, Sendable {
    public var `in`: Double
    public var out: Double
}

public struct ModelInfo: Codable, Sendable {
    public var provider: String
    public var context: Int
    public var vision: Bool
    public var jsonSchema: Bool
    public var promptCaching: Bool
    public var thinking: Bool
    public var price: ModelPrice
    public var priceUnknown: Bool?
    enum CodingKeys: String, CodingKey {
        case provider, context, vision, thinking, price
        case priceUnknown = "price_unknown"
        case jsonSchema = "json_schema"
        case promptCaching = "prompt_caching"
    }
}

public struct ProviderInfo: Codable, Sendable {
    public var kind: String
    public var baseURL: String
    public var keyID: String
    enum CodingKeys: String, CodingKey { case kind; case baseURL = "base_url"; case keyID = "key_id" }
}

public struct Route: Codable, Sendable {
    public var provider: String?
    public var model: String
    public var temperature: Double
    public var maxTokens: Int
    public var jsonMode: Bool
    enum CodingKeys: String, CodingKey { case provider, model, temperature; case maxTokens = "max_tokens"; case jsonMode = "json_mode" }
}

public struct SearchInfo: Codable, Sendable {
    public var kind: String
    public var keyID: String
    public var baseURL: String
    enum CodingKeys: String, CodingKey { case kind; case keyID = "key_id"; case baseURL = "base_url" }
}

public struct ModelsConfig: Codable, Sendable {
    public var version: Int
    public var providers: [String: ProviderInfo]
    public var models: [String: ModelInfo]
    public var routes: [String: Route]
    public var defaultProfile: String
    public var search: SearchInfo?
    enum CodingKeys: String, CodingKey { case version, providers, models, routes, search; case defaultProfile = "default_profile" }
}

public struct ProfileDoc: Codable, Sendable {
    public var version: Int
    public var name: String
    public var routes: [String: Route]
}

public enum ModelRoutingError: Error, CustomStringConvertible {
    case missing(String)
    case capability(String)
    public var description: String {
        switch self {
        case .missing(let m): return m
        case .capability(let m): return m
        }
    }
}

public enum ModelRouting {
    public static let tasks = ["topics", "facts_extract", "facts_check", "script", "script_review",
                               "director_shots", "director_scene", "director_cast", "new_piece_code",
                               "look_review", "look_fix", "score", "cues"]

    public static func loadConfig(_ paths: Paths) throws -> ModelsConfig {
        let url = paths.repoRoot.appendingPathComponent("config/models.json")
        guard FileManager.default.fileExists(atPath: url.path) else { throw ModelRoutingError.missing(url.path) }
        return try JSONDecoder().decode(ModelsConfig.self, from: Data(contentsOf: url))
    }

    public static func loadProfile(_ paths: Paths, _ name: String) throws -> ProfileDoc {
        let url = paths.repoRoot.appendingPathComponent("config/profiles/\(name).json")
        guard FileManager.default.fileExists(atPath: url.path) else { throw ModelRoutingError.missing("profile \(name) not found") }
        return try JSONDecoder().decode(ProfileDoc.self, from: Data(contentsOf: url))
    }

    public static func profileNames(_ paths: Paths) -> [String] {
        let dir = paths.repoRoot.appendingPathComponent("config/profiles")
        return (try? FileManager.default.contentsOfDirectory(atPath: dir.path))?.filter { $0.hasSuffix(".json") }.map { String($0.dropLast(5)) }.sorted() ?? []
    }

    public static func resolve(_ task: String, profile: String, paths: Paths, config: ModelsConfig? = nil) throws -> Route {
        let cfg = try config ?? loadConfig(paths)
        let prof = try loadProfile(paths, profile.isEmpty ? cfg.defaultProfile : profile)
        guard var r = prof.routes[task] else { throw ModelRoutingError.missing("task \(task) missing from profile \(prof.name)") }
        guard let m = cfg.models[r.model] else { throw ModelRoutingError.missing("model \(r.model) not in config/models.json") }
        r.provider = m.provider
        return r
    }

    public static func check(_ name: String, paths: Paths) throws -> [String] {
        let cfg = try loadConfig(paths)
        let prof = try loadProfile(paths, name)
        var issues: [String] = []
        for task in tasks {
            guard let r = prof.routes[task] else { issues.append("\(task): missing"); continue }
            guard let m = cfg.models[r.model] else { issues.append("\(task): model \(r.model) missing"); continue }
            guard cfg.providers[m.provider] != nil else { issues.append("\(task): provider \(m.provider) missing"); continue }
            if task == "look_review" && !m.vision { issues.append("\(task): \(r.model) has no vision") }
            if (task.hasPrefix("director_") || task == "new_piece_code") && m.context < 128_000 { issues.append("\(task): \(r.model) context < 128k") }
            if (task.hasPrefix("director_") || task == "new_piece_code") && !m.jsonSchema && !m.jsonSchema { issues.append("\(task): \(r.model) has no JSON mode") }
        }
        return issues
    }
}
