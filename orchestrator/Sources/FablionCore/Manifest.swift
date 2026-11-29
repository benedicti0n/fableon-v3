import Foundation

public enum StageStatus: String, Codable, Sendable {
    case pending, running, done, failed, stale
}

public struct StageRecord: Codable, Sendable {
    public var status: StageStatus
    public var inputHash: String?
    public var outputs: [String]
    public var startedAt: String?
    public var finishedAt: String?
    public var durationS: Double?
    public var logPath: String?
    public var error: String?
    public var source: String?
    /// Every LLM call this stage made: task, provider, model, profile, tokens,
    /// cost, latency, cache state, prompt-template hash, fallback origin.
    public var usage: [LLMUsage]?

    public init(status: StageStatus = .pending, inputHash: String? = nil, outputs: [String] = [],
                startedAt: String? = nil, finishedAt: String? = nil, durationS: Double? = nil,
                logPath: String? = nil, error: String? = nil, source: String? = nil,
                usage: [LLMUsage]? = nil) {
        self.status = status
        self.inputHash = inputHash
        self.outputs = outputs
        self.startedAt = startedAt
        self.finishedAt = finishedAt
        self.durationS = durationS
        self.logPath = logPath
        self.error = error
        self.source = source
        self.usage = usage
    }
}

public struct Manifest: Codable, Sendable {
    public var version: Int
    public var stages: [String: StageRecord]

    public init(version: Int = 1, stages: [String: StageRecord] = [:]) {
        self.version = version
        self.stages = stages
    }
}

public final class ManifestStore {
    public private(set) var manifest: Manifest
    public let url: URL

    public init(projectRoot: URL) throws {
        self.url = projectRoot.appendingPathComponent("manifest.json")
        if FileManager.default.fileExists(atPath: url.path) {
            let data = try Data(contentsOf: url)
            self.manifest = (try? JSONDecoder().decode(Manifest.self, from: data)) ?? Manifest()
        } else {
            self.manifest = Manifest()
        }
        // A stage left "running" means the previous process died mid-stage: fail it on the next load.
        var recovered = false
        for (id, record) in manifest.stages where record.status == .running {
            var r = record
            r.status = .failed
            r.finishedAt = ISOTime.now()
            r.error = r.error ?? "interrupted (process stopped while the stage was running)"
            manifest.stages[id] = r
            recovered = true
        }
        if recovered { try save() }
    }

    public func record(_ id: String) -> StageRecord? { manifest.stages[id] }

    public func set(_ id: String, _ record: StageRecord) throws {
        manifest.stages[id] = record
        try save()
    }

    public func save() throws {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        let data = try encoder.encode(manifest)
        try data.write(to: url, options: .atomic)
    }
}

public enum ISOTime {
    public static func now() -> String {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f.string(from: Date())
    }
}
