import Foundation

func machineWorkers(_ paths: Paths) -> Int {
    guard let data = try? Data(contentsOf: paths.machineProfile),
          let value = try? JSONDecoder().decode(JSONValue.self, from: data),
          let object = value.objectValue else { return 1 }
    if case .int(let w)? = object["workers"] { return max(1, w) }
    return 1
}

func lookApproval(_ project: Project) -> String {
    let url = project.root.appendingPathComponent("08_look/APPROVED")
    return ((try? String(contentsOf: url, encoding: .utf8)) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
}

public struct RenderStage: Stage {
    public let id = "S9"
    public let title = "Full render"
    public var dependencies: [String] { ["S8"] }
    public var engineScoped: Bool { true }
    public init() {}

    public func inputs(_ project: Project, _ paths: Paths) throws -> [URL] {
        [projectURL(project, "project.json"), projectURL(project, "07_cast/film.json")]
    }

    public func config(_ project: Project, _ paths: Paths) -> JSONValue {
        let workers = project.render.workers ?? machineWorkers(paths)
        return .object([
            "scale": .string(project.render.scale),
            "workers": .int(workers),
            "composition": .string(project.composition),
            "approval": .string(lookApproval(project)),
        ])
    }

    public func outputs(_ project: Project, _ paths: Paths) -> [URL] {
        [projectURL(project, "09_render/video_silent.mp4"), projectURL(project, "09_render/render_farm.json")]
    }

    public func run(_ ctx: StageContext) async throws {
        let approval = lookApproval(ctx.project)
        guard !approval.isEmpty, approval != "missing" else { throw StageError.notApproved("S9") }
        guard let lookHash = ctx.stageHashes["S8"], approval == lookHash else {
            throw StageError.notApproved("S9")
        }
        let workers = ctx.project.render.workers ?? machineWorkers(ctx.paths)
        let out = ctx.url("09_render").path
        try await ctx.sh("cd engine && COMP=\(ctx.project.composition) FILM=\"\(ctx.url("07_cast/film.json").path)\" node scripts/render_farm.mjs \(ctx.project.render.scale) \(workers) 256 \"\(out)\"", timeout: 7200)
        ctx.log("render: \(ctx.project.render.scale), \(workers) worker(s)")
    }
}
