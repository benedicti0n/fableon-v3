import Foundation

public struct ScoreStage: Stage {
    public let id = "S10"
    public let title = "Score"
    public var dependencies: [String] { ["S4"] }
    public var audioScoped: Bool { true }
    public init() {}

    public func inputs(_ project: Project, _ paths: Paths) throws -> [URL] {
        [projectURL(project, "project.json"), projectURL(project, "04_timing/clock.json")]
    }
    public func config(_ project: Project, _ paths: Paths) -> JSONValue { .object(["code": .string("score.py")]) }
    public func outputs(_ project: Project, _ paths: Paths) -> [URL] { [projectURL(project, "10_score/music_raw.wav")] }
    public func run(_ ctx: StageContext) async throws {
        let script = ctx.projectRoot.appendingPathComponent("code/score.py").path
        try await ctx.sh("\"$PY\" \"\(script)\" --project \"\(ctx.projectRoot.path)\" --lib \"\(ctx.paths.audioLib.path)\"", timeout: 900)
    }
}

public struct SFXStage: Stage {
    public let id = "S11"
    public let title = "Sound effects"
    public var dependencies: [String] { ["S4"] }
    public var audioScoped: Bool { true }
    public init() {}

    public func inputs(_ project: Project, _ paths: Paths) throws -> [URL] {
        ["03_voice/voice.wav", "04_timing/words.json", "04_timing/clock.json", "code/sfx.py"].map { projectURL(project, $0) }
    }
    public func config(_ project: Project, _ paths: Paths) -> JSONValue { .object(["code": .string("sfx.py")]) }
    public func outputs(_ project: Project, _ paths: Paths) -> [URL] {
        [projectURL(project, "11_sfx/stem_sfx.wav"), projectURL(project, "11_sfx/cues.md")]
    }
    public func run(_ ctx: StageContext) async throws {
        let script = ctx.projectRoot.appendingPathComponent("code/sfx.py").path
        try await ctx.sh("\"$PY\" \"\(script)\" --project \"\(ctx.projectRoot.path)\" --lib \"\(ctx.paths.audioLib.path)\"", timeout: 900)
    }
}

public struct MixStage: Stage {
    public let id = "S12"
    public let title = "Mix"
    public var dependencies: [String] { ["S10", "S11"] }
    public var audioScoped: Bool { true }
    public init() {}

    public func inputs(_ project: Project, _ paths: Paths) throws -> [URL] {
        ["03_voice/voice.wav", "04_timing/words.json", "10_score/music_raw.wav", "11_sfx/stem_sfx.wav", "code/mix.py"].map { projectURL(project, $0) }
    }
    public func config(_ project: Project, _ paths: Paths) -> JSONValue {
        .object(["code": .string("mix.py"), "target_lufs": .double(-15.0), "max_true_peak": .double(-1.0)])
    }
    public func outputs(_ project: Project, _ paths: Paths) -> [URL] {
        ["12_mix/mix.wav", "12_mix/stem_voice.wav", "12_mix/stem_music.wav", "12_mix/stem_sfx.wav", "12_mix/report.json"].map { projectURL(project, $0) }
    }
    public func run(_ ctx: StageContext) async throws {
        let script = ctx.projectRoot.appendingPathComponent("code/mix.py").path
        try await ctx.sh("\"$PY\" \"\(script)\" --project \"\(ctx.projectRoot.path)\" --lib \"\(ctx.paths.audioLib.path)\"", timeout: 900)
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
