import Foundation

/// Computes a stage's cache key without running it (used by `fablion approve` and `fablion status`).
public struct StageHasher {
    public let project: Project
    public let paths: Paths
    public let stages: [Stage]
    private let graph: StageGraph
    private let engine: String
    private let audio: String

    public init(projectRoot: URL, paths: Paths, stages: [Stage] = makeStages()) throws {
        self.project = try Project.load(projectRoot)
        self.paths = paths
        self.stages = stages
        self.graph = try StageGraph(stages)
        self.engine = try Hasher.engineVersion(paths)
        self.audio = try Hasher.audioVersion(paths)
    }

    public func hash(_ id: String) throws -> String {
        guard let stage = graph.stage(id) else { throw StageGraphError.unknownStage(id) }
        let inputs = try stage.inputs(project, paths)
        return try Hasher.stageHash(id: stage.id, version: stage.version, inputs: inputs,
                                    config: stage.config(project, paths),
                                    engine: stage.engineScoped ? engine : "",
                                    audio: stage.audioScoped ? audio : "")
    }
}
