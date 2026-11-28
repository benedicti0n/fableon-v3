import Testing
import Foundation
@testable import FablionCore

private struct Dummy: Stage {
    let id: String
    var dependencies: [String] = []
    var title: String { id }
    func outputs(_ project: Project, _ paths: Paths) -> [URL] { [] }
    func run(_ ctx: StageContext) async throws {}
}

private func makeGraph() throws -> StageGraph {
    try StageGraph([Dummy(id: "S3", dependencies: ["S2"]), Dummy(id: "S1"), Dummy(id: "S2", dependencies: ["S1"])])
}

@Test func topologicalOrder() throws {
    #expect(try makeGraph().ordered.map(\.id) == ["S1", "S2", "S3"])
}

@Test func selections() throws {
    let g = try makeGraph()
    #expect(try g.selection(from: "S2", to: nil, only: nil, force: [], noDoctor: false).map(\.id) == ["S2", "S3"])
    #expect(try g.selection(from: nil, to: "S2", only: nil, force: [], noDoctor: false).map(\.id) == ["S1", "S2"])
    #expect(try g.selection(from: nil, to: nil, only: "S2", force: [], noDoctor: false).map(\.id) == ["S2"])
}

@Test func unknownStage() throws {
    let g = try makeGraph()
    #expect(throws: StageGraphError.self) {
        _ = try g.selection(from: "NOPE", to: nil, only: nil, force: [], noDoctor: false)
    }
}
