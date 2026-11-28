import Foundation

public struct LookStage: Stage {
    public let id = "S8"
    public let title = "Look stills"
    public var dependencies: [String] { ["S4", "S5", "S6", "S7"] }
    public var engineScoped: Bool { true }
    public init() {}

    private let round = "08_look/round_1"

    public func inputs(_ project: Project, _ paths: Paths) throws -> [URL] {
        [projectURL(project, "project.json"), projectURL(project, "07_cast/film.json")]
    }

    public func config(_ project: Project, _ paths: Paths) -> JSONValue {
        .object([
            "scale": .double(0.5),
            "quality": .int(90),
            "frames": .array(project.reviewFrames.map { .int($0) }),
        ])
    }

    public func outputs(_ project: Project, _ paths: Paths) -> [URL] {
        var out = project.reviewFrames.map { projectURL(project, "\(round)/f\($0).jpg") }
        out.append(projectURL(project, "\(round)/sheet.jpg"))
        out.append(projectURL(project, "\(round)/checks.json"))
        return out
    }

    public func run(_ ctx: StageContext) async throws {
        let dir = ctx.url(round)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let frames = ctx.project.reviewFrames.map(String.init).joined(separator: ",")
        let prefix = dir.appendingPathComponent("f").path
        let sheet = dir.appendingPathComponent("sheet.jpg").path
        let checks = dir.appendingPathComponent("checks.json").path
        try await ctx.sh("cd engine && COMP=\(ctx.project.composition) FILM=\"\(ctx.url("07_cast/film.json").path)\" node scripts/stills.mjs \"\(prefix)\" \(frames) 0.5 90", timeout: 1800)
        try await ctx.sh("\"$PY\" engine/scripts/sheet.py \"\(prefix)\" \"\(sheet)\" \(frames)", timeout: 300)
        try await ctx.sh("\"$PY\" engine/scripts/blank_check.py \"\(prefix)\" \(frames) \"\(checks)\"", timeout: 300)
        ctx.log("look: \(ctx.project.reviewFrames.count) review frames in \(round)")
    }
}
