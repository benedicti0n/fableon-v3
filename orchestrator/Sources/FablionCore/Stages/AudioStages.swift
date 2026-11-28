import Foundation

public struct ScoreStage: Stage {
    public let id = "S10"
    public let title = "Score"
    public var dependencies: [String] { ["S4"] }
    public var audioScoped: Bool { true }
    public init() {}

    public func inputs(_ project: Project, _ paths: Paths) throws -> [URL] {
        ["project.json", "04_timing/clock.json", "10_score/score.json"].map { projectURL(project, $0) }
    }
    public func config(_ project: Project, _ paths: Paths) -> JSONValue { .object(["runtime": .string("score-v1")]) }
    public func outputs(_ project: Project, _ paths: Paths) -> [URL] { [projectURL(project, "10_score/music_raw.wav")] }
    public func run(_ ctx: StageContext) async throws {
        try await ctx.sh("PYTHONPATH=\"\(ctx.paths.repoRoot.path)\" \"$PY\" -m audio.runtime score \"\(ctx.projectRoot.path)\"", timeout: 900)
    }
}

public struct SFXStage: Stage {
    public let id = "S11"
    public let title = "Sound effects"
    public var dependencies: [String] { ["S4"] }
    public var audioScoped: Bool { true }
    public init() {}

    public func inputs(_ project: Project, _ paths: Paths) throws -> [URL] {
        var xs = ["04_timing/clock.json", "07_cast/events.json", "11_sfx/cues.json"].map { projectURL(project, $0) }
        let voice = projectURL(project, "03_voice/voice.wav")
        if FileManager.default.fileExists(atPath: voice.path) { xs.append(voice) }
        return xs
    }
    public func config(_ project: Project, _ paths: Paths) -> JSONValue { .object(["runtime": .string("sfx-v1")]) }
    public func outputs(_ project: Project, _ paths: Paths) -> [URL] {
        [projectURL(project, "11_sfx/stem_sfx.wav"), projectURL(project, "11_sfx/cues.md")]
    }
    public func run(_ ctx: StageContext) async throws {
        try await ctx.sh("PYTHONPATH=\"\(ctx.paths.repoRoot.path)\" \"$PY\" -m audio.runtime sfx \"\(ctx.projectRoot.path)\"", timeout: 900)
    }
}

public struct MixStage: Stage {
    public let id = "S12"
    public let title = "Mix"
    public var dependencies: [String] { ["S10", "S11"] }
    public var audioScoped: Bool { true }
    public init() {}

    public func inputs(_ project: Project, _ paths: Paths) throws -> [URL] {
        var xs = ["04_timing/clock.json", "10_score/music_raw.wav", "11_sfx/stem_sfx.wav", "12_mix/mix.json"].map { projectURL(project, $0) }
        for rel in ["03_voice/voice.wav", "04_timing/words.json"] {
            let url = projectURL(project, rel)
            if FileManager.default.fileExists(atPath: url.path) { xs.append(url) }
        }
        return xs
    }
    public func config(_ project: Project, _ paths: Paths) -> JSONValue {
        .object(["runtime": .string("mix-v1"), "target_lufs": .double(-15.0), "max_true_peak": .double(-1.0)])
    }
    public func outputs(_ project: Project, _ paths: Paths) -> [URL] {
        ["12_mix/mix.wav", "12_mix/stem_voice.wav", "12_mix/stem_music.wav", "12_mix/stem_sfx.wav", "12_mix/report.json"].map { projectURL(project, $0) }
    }
    public func run(_ ctx: StageContext) async throws {
        try await ctx.sh("PYTHONPATH=\"\(ctx.paths.repoRoot.path)\" \"$PY\" -m audio.runtime mix \"\(ctx.projectRoot.path)\"", timeout: 900)
        let report: JSONValue = try ctx.readJSON("12_mix/report.json")
        guard let ok = report.objectValue?["ok"]?.objectValue,
              ok["lufs"] == .bool(true), ok["true_peak"] == .bool(true) else {
            throw StageError.validation("mix is outside -15.0 LUFS ±0.1 or above -1.0 dBTP")
        }
        if let lufs = report.objectValue?["lufs"], let tp = report.objectValue?["true_peak_dbtp"] {
            ctx.log("mix: \(lufs.canonicalString()) LUFS, \(tp.canonicalString()) dBTP")
        }
    }
}
