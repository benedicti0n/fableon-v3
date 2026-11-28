import Testing
import Foundation
@testable import FablionCore

@Test func s9RefusesWithoutMatchingApproval() async throws {
    let paths = try Paths.detect()
    let source = paths.repoRoot.appendingPathComponent("projects/pisa/project.json")
    let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try FileManager.default.createDirectory(at: dir.appendingPathComponent("08_look"), withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: dir) }
    try FileManager.default.copyItem(at: source, to: dir.appendingPathComponent("project.json"))
    try "deadbeef\n".write(to: dir.appendingPathComponent("08_look/APPROVED"), atomically: true, encoding: .utf8)
    let project = try Project.load(dir)
    let ctx = StageContext(project: project, projectRoot: dir, paths: paths,
                           sidecar: Sidecar(root: paths.repoRoot), inputHash: "x",
                           stageHashes: ["S8": "expected"], log: { _ in })
    var blocked = false
    do {
        try await RenderStage().run(ctx)
    } catch let error as StageError {
        if case .notApproved = error { blocked = true }
    }
    #expect(blocked)
}
