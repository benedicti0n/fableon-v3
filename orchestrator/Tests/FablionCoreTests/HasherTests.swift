import Testing
import Foundation
@testable import FablionCore

@Test func fileHashStableAndSensitive() throws {
    let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: dir) }
    let file = dir.appendingPathComponent("a.txt")
    try "hello".write(to: file, atomically: true, encoding: .utf8)
    let h1 = try Hasher.hash(files: [file])
    #expect(h1 == (try Hasher.hash(files: [file])))
    try "hellp".write(to: file, atomically: true, encoding: .utf8)
    #expect(h1 != (try Hasher.hash(files: [file])))
}

@Test func canonicalJSONIgnoresKeyOrder() {
    let a = JSONValue.object(["b": .int(1), "a": .array([.string("x"), .int(2)])])
    let b = JSONValue.object(["a": .array([.string("x"), .int(2)]), "b": .int(1)])
    #expect(a.canonicalString() == b.canonicalString())
}

@Test func stageHashConfigOrderDoesNotMatter() throws {
    let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: dir) }
    let file = dir.appendingPathComponent("a.txt")
    try "hello".write(to: file, atomically: true, encoding: .utf8)
    let c1 = JSONValue.object(["x": .int(1), "y": .string("z")])
    let c2 = JSONValue.object(["y": .string("z"), "x": .int(1)])
    let h1 = try Hasher.stageHash(id: "S", version: "1", inputs: [file], config: c1, engine: "e", audio: "a")
    let h2 = try Hasher.stageHash(id: "S", version: "1", inputs: [file], config: c2, engine: "e", audio: "a")
    #expect(h1 == h2)
    let h3 = try Hasher.stageHash(id: "S", version: "1", inputs: [file], config: c1, engine: "e", audio: "b")
    #expect(h1 != h3)
}
