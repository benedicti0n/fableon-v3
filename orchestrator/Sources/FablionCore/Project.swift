import Foundation

public enum ProjectError: Error, CustomStringConvertible {
    case notFound(String)
    case invalid(String)
    case missing(String)

    public var description: String {
        switch self {
        case .notFound(let p): return "project not found: \(p)"
        case .invalid(let m): return "invalid project: \(m)"
        case .missing(let m): return "missing: \(m)"
        }
    }
}

public struct RenderSettings: Codable, Sendable {
    public var scale: String
    public var workers: Int?

    public init(scale: String = "1080p", workers: Int? = nil) {
        self.scale = scale
        self.workers = workers
    }
}

public struct VoiceSettings: Codable, Sendable {
    public var provider: String
    public var model: String
    public var speaker: String
    public var pace: Double
}

public struct Project: Codable, Sendable {
    public var id: String
    public var title: String
    public var language: String
    public var fps: Int
    public var composition: String
    public var compositionDir: String
    public var width: Int
    public var height: Int
    public var reviewFrames: [Int]
    public var render: RenderSettings
    public var voice: VoiceSettings
    public var aiProfile: String?
    public var aiOverrides: [String: Route]?
    public var aiAllowedProviders: [String]?
    public var targetSeconds: Double?
    public var source: String?
    /// Directory that contains project.json (not encoded).
    public var root: URL = URL(fileURLWithPath: ".")

    enum CodingKeys: String, CodingKey {
        case id, title, language, fps, composition
        case compositionDir = "composition_dir"
        case width, height
        case reviewFrames = "review_frames"
        case render, voice
        case aiProfile = "ai_profile"
        case aiOverrides = "ai_overrides"
        case aiAllowedProviders = "ai_allowed_providers"
        case targetSeconds = "target_seconds"
        case source
    }

    public static func load(_ directory: URL) throws -> Project {
        let url = directory.appendingPathComponent("project.json")
        guard FileManager.default.fileExists(atPath: url.path) else { throw ProjectError.notFound(url.path) }
        let data = try Data(contentsOf: url)
        var project = try JSONDecoder().decode(Project.self, from: data)
        project.root = directory.standardizedFileURL
        try project.validate()
        return project
    }

    public func validate() throws {
        guard id.range(of: "^[a-z0-9][a-z0-9_-]*$", options: .regularExpression) != nil else {
            throw ProjectError.invalid("id must match ^[a-z0-9][a-z0-9_-]*$")
        }
        guard fps > 0, fps <= 120 else { throw ProjectError.invalid("fps must be 1...120") }
        guard width >= 16, height >= 16 else { throw ProjectError.invalid("width/height must be positive") }
        guard !composition.isEmpty, !compositionDir.isEmpty else { throw ProjectError.invalid("composition and composition_dir are required") }
        guard !reviewFrames.isEmpty, reviewFrames.allSatisfy({ $0 >= 0 }) else {
            throw ProjectError.invalid("review_frames must be a non-empty list of frame numbers")
        }
        guard !render.scale.isEmpty else { throw ProjectError.invalid("render.scale is required") }
        if let workers = render.workers, workers < 1 { throw ProjectError.invalid("render.workers must be >= 1") }
    }
}

public struct Paths: Sendable {
    public let repoRoot: URL

    public init(repoRoot: URL) {
        self.repoRoot = repoRoot.standardizedFileURL
    }

    public var engine: URL { repoRoot.appendingPathComponent("engine") }
    public var audioLib: URL { repoRoot.appendingPathComponent("audio/lib") }
    public var tools: URL { repoRoot.appendingPathComponent("tools") }
    public var scripts: URL { engine.appendingPathComponent("scripts") }
    public var machineProfile: URL { engine.appendingPathComponent("config/machine.json") }

    public func project(_ directory: URL) -> URL { directory.standardizedFileURL }

    /// Walk up from the current directory (then the executable) until the repo marker is found.
    public static func detect() throws -> Paths {
        var candidates: [URL] = [URL(fileURLWithPath: FileManager.default.currentDirectoryPath)]
        if let exe = Bundle.main.executableURL { candidates.append(exe.deletingLastPathComponent()) }
        for start in candidates {
            var dir = start
            for _ in 0..<8 {
                if FileManager.default.fileExists(atPath: dir.appendingPathComponent("engine/package.json").path),
                   FileManager.default.fileExists(atPath: dir.appendingPathComponent("tools/env.sh").path) {
                    return Paths(repoRoot: dir)
                }
                dir.deleteLastPathComponent()
            }
        }
        throw ProjectError.notFound("repository root (engine/package.json + tools/env.sh)")
    }
}
