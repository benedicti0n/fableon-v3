import Foundation

public struct ModelPrice: Codable, Sendable {
    public var `in`: Double
    public var out: Double
}

public struct ModelPriceSource: Codable, Sendable {
    public var url: String
    public var date: String
    public var note: String?
}

public struct ModelInfo: Codable, Sendable {
    public var provider: String
    public var context: Int
    public var vision: Bool
    public var jsonSchema: Bool
    public var promptCaching: Bool
    public var thinking: Bool
    public var price: ModelPrice
    public var priceSource: ModelPriceSource?
    public var priceUnknown: Bool?
    enum CodingKeys: String, CodingKey {
        case provider, context, vision, thinking, price
        case priceSource = "price_source"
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
    public var thinking: Bool?
    public var model: String
    public var temperature: Double
    public var maxTokens: Int
    public var jsonMode: Bool
    public var fallbacks: [String]? = nil
    enum CodingKeys: String, CodingKey { case provider, model, temperature, fallbacks; case maxTokens = "max_tokens"; case jsonMode = "json_mode" }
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
        for f in r.fallbacks ?? [] where cfg.models[f] == nil {
            throw ModelRoutingError.missing("fallback \(f) for \(task) not in config/models.json")
        }
        r.provider = m.provider
        r.thinking = m.thinking
        return r
    }

    public static func stage(for task: String) -> String {
        switch task {
        case "topics", "facts_extract", "facts_check": return "S1"
        case "script", "script_review": return "S2"
        case "director_shots": return "S5"
        case "director_scene", "new_piece_code": return "S6"
        case "director_cast": return "S7"
        case "look_review", "look_fix": return "S8"
        case "score": return "S10"
        case "cues": return "S11"
        default: return "AI"
        }
    }

    public static func check(_ name: String, paths: Paths) throws -> [String] {
        let cfg = try loadConfig(paths)
        let prof = try loadProfile(paths, name)
        var issues: [String] = []
        for (name, m) in cfg.models {
            if m.price.in <= 0 || m.price.out <= 0 { issues.append("model \(name): price must be positive") }
            guard let src = m.priceSource else { issues.append("model \(name): price_source missing"); continue }
            if !src.url.hasPrefix("http") { issues.append("model \(name): price_source url") }
            if src.date.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) == nil {
                issues.append("model \(name): price_source date")
            }
        }
        for task in tasks {
            guard let r = prof.routes[task] else { issues.append("\(task): missing"); continue }
            guard let m = cfg.models[r.model] else { issues.append("\(task): model \(r.model) missing"); continue }
            guard cfg.providers[m.provider] != nil else { issues.append("\(task): provider \(m.provider) missing"); continue }
            for f in r.fallbacks ?? [] where cfg.models[f] == nil { issues.append("\(task): fallback \(f) missing") }
            if task == "look_review" && !m.vision { issues.append("\(task): \(r.model) has no vision") }
            if (task.hasPrefix("director_") || task == "new_piece_code") && m.context < 128_000 { issues.append("\(task): \(r.model) context < 128k") }
            if (task.hasPrefix("director_") || task == "new_piece_code") && !m.jsonSchema && !m.jsonSchema { issues.append("\(task): \(r.model) has no JSON mode") }
        }
        return issues
    }
}
