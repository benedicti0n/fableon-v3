import Testing
import Foundation
@testable import FablionCore

@Test func sidecarTimeout() async throws {
    let paths = try Paths.detect()
    let sidecar = Sidecar(root: paths.repoRoot)
    let result = try await sidecar.run("sleep 5", timeout: 0.4)
    #expect(result.timedOut)
    #expect(result.durationS < 4.0)
}

@Test func sidecarInterrupt() async throws {
    let paths = try Paths.detect()
    let sidecar = Sidecar(root: paths.repoRoot)
    let task = Task { try await sidecar.run("sleep 5") }
    try await Task.sleep(nanoseconds: 300_000_000)
    sidecar.interruptCurrent()
    let result = try await task.value
    #expect(result.exitCode == 130)
    #expect(result.durationS < 3.0)
}
