import Testing
import Foundation
@testable import FablionCore

@Test func manifestCrashRecovery() throws {
    let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: dir) }
    let store = try ManifestStore(projectRoot: dir)
    try store.set("S1", StageRecord(status: .running, inputHash: "abc", startedAt: ISOTime.now()))
    #expect(FileManager.default.fileExists(atPath: dir.appendingPathComponent("manifest.json").path))
    let reloaded = try ManifestStore(projectRoot: dir)
    let record = reloaded.record("S1")
    #expect(record?.status == .failed)
    #expect(record?.error?.contains("interrupted") ?? false)
}

@Test func manifestDonePersists() throws {
    let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: dir) }
    let store = try ManifestStore(projectRoot: dir)
    try store.set("S2", StageRecord(status: .done, inputHash: "h", outputs: ["a"], durationS: 1.2))
    let reloaded = try ManifestStore(projectRoot: dir)
    #expect(reloaded.record("S2")?.status == .done)
    #expect(reloaded.record("S2")?.outputs == ["a"])
}
