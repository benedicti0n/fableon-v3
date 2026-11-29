import Foundation

/// S5-S7 hash only the data library and schemas plus their own JSON, not the whole engine.
private func filmEngineInputs(_ paths: Paths) -> [URL] {
    [paths.engine.appendingPathComponent("src/core/data"),
     paths.engine.appendingPathComponent("src/core/library"),
     paths.repoRoot.appendingPathComponent("schemas")]
}

private func validateProject(_ ctx: StageContext) async throws {
    try await ctx.sh("node engine/scripts/validate.mjs \"\(ctx.projectRoot.path)\"", timeout: 120)
}

/// Resolve beats that use word anchors ("L3W5") into frames. The LLM never
/// computes frames: frame = word start frame - lead. `ramp` allows lead up to 10.
private func resolveBeats(_ ctx: StageContext) throws {
    guard ctx.exists("05_shots/beats.json"), ctx.exists("04_timing/words.json"), ctx.exists("04_timing/clock.json") else { return }
    let clock = try ctx.readJSON("04_timing/clock.json")
    guard let co = clock.objectValue, let fps = co["fps"]?.intValueForStatus, fps > 0 else {
        throw StageError.validation("clock.json has no fps")
    }
    let words: [WordTiming] = try decodeFile([WordTiming].self, "04_timing/words.json", ctx)
    let starts = BeatResolver.starts(words: words, fps: fps)
    let beatsDoc = try ctx.readJSON("05_shots/beats.json")
    guard case .object(let beats) = beatsDoc else { throw StageError.validation("beats.json must be an object") }
    let result = try BeatResolver.resolve(beats, starts: starts)
    if result.changed {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        try encoder.encode(JSONValue.object(result.beats)).write(to: ctx.url("05_shots/beats.json"), options: .atomic)
        ctx.log("resolved anchored beats")
    }
}

public struct ShotsStage: Stage {
    public let id = "S5"
    public let title = "Shots + camera"
    public var dependencies: [String] { ["S4"] }
    public var engineScoped: Bool { false }
    public init() {}
    public func inputs(_ project: Project, _ paths: Paths) throws -> [URL] {
        ["project.json", "05_shots/beats.json", "05_shots/shots.json"].map { projectURL(project, $0) } + filmEngineInputs(paths)
    }
    public func config(_ project: Project, _ paths: Paths) -> JSONValue { .object(["validator": .string("ajv-2020-1"), "evaluator": .string("film-v1")]) }
    public func outputs(_ project: Project, _ paths: Paths) -> [URL] {
        ["05_shots/beats.json", "05_shots/shots.json"].map { projectURL(project, $0) }
    }
    public func run(_ ctx: StageContext) async throws {
        try resolveBeats(ctx)
        try await validateProject(ctx)
    }
}

public struct SceneStage: Stage {
    public let id = "S6"
    public let title = "Scene + tracks"
    public var dependencies: [String] { ["S5"] }
    public var engineScoped: Bool { false }
    public init() {}
    public func inputs(_ project: Project, _ paths: Paths) throws -> [URL] {
        ["project.json", "06_scene/tracks.json", "06_scene/scene.json"].map { projectURL(project, $0) } + filmEngineInputs(paths)
    }
    public func config(_ project: Project, _ paths: Paths) -> JSONValue { .object(["validator": .string("ajv-2020-1"), "evaluator": .string("film-v1")]) }
    public func outputs(_ project: Project, _ paths: Paths) -> [URL] {
        ["06_scene/tracks.json", "06_scene/scene.json"].map { projectURL(project, $0) }
    }
    public func run(_ ctx: StageContext) async throws { try await validateProject(ctx) }
}

public struct CastStage: Stage {
    public let id = "S7"
    public let title = "Cast + fx + film bundle"
    public var dependencies: [String] { ["S6"] }
    public var engineScoped: Bool { false }
    public init() {}
    public func inputs(_ project: Project, _ paths: Paths) throws -> [URL] {
        ["project.json", "04_timing/clock.json", "05_shots/beats.json", "05_shots/shots.json",
         "06_scene/tracks.json", "06_scene/scene.json", "07_cast/cast.json", "07_cast/fx.json"].map { projectURL(project, $0) } + filmEngineInputs(paths)
    }
    public func config(_ project: Project, _ paths: Paths) -> JSONValue { .object(["validator": .string("ajv-2020-1"), "assembler": .string("film-v1")]) }
    public func outputs(_ project: Project, _ paths: Paths) -> [URL] {
        ["07_cast/cast.json", "07_cast/fx.json", "07_cast/film.json", "07_cast/events.json", "13_qa/planned.json"].map { projectURL(project, $0) }
    }
    public func run(_ ctx: StageContext) async throws {
        try await validateProject(ctx)
        try await ctx.sh("node engine/scripts/assemble_film.mjs \"\(ctx.projectRoot.path)\"", timeout: 300)
        try await ctx.sh("npx tsx engine/scripts/events.mts \"\(ctx.projectRoot.path)\"", timeout: 300)
        try await ctx.sh("node engine/scripts/planned.mjs \"\(ctx.projectRoot.path)\"", timeout: 300)
    }
}
