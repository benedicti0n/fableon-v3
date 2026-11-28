import Foundation

public struct SidecarResult: Sendable {
    public let exitCode: Int32
    public let tail: [String]
    public let timedOut: Bool
    public let durationS: Double

    public init(exitCode: Int32, tail: [String], timedOut: Bool, durationS: Double) {
        self.exitCode = exitCode
        self.tail = tail
        self.timedOut = timedOut
        self.durationS = durationS
    }
}

/// Runs a shell command from the repo root with tools/env.sh sourced, streams its output and keeps a tail.
public final class Sidecar: @unchecked Sendable {
    public let root: URL
    private let lock = NSLock()
    private var current: Process?
    private var interrupted = false

    public init(root: URL) {
        self.root = root
    }

    public func interruptCurrent() {
        lock.lock()
        interrupted = true
        let p = current
        lock.unlock()
        p?.interrupt()
    }

    public func run(_ command: String, timeout: TimeInterval? = nil, log: ((String) -> Void)? = nil) async throws -> SidecarResult {
        try await withCheckedThrowingContinuation { cont in
            DispatchQueue.global(qos: .userInitiated).async {
                do {
                    cont.resume(returning: try self.runBlocking(command, timeout: timeout, log: log))
                } catch {
                    cont.resume(throwing: error)
                }
            }
        }
    }

    private final class Buffer: @unchecked Sendable {
        private let lock = NSLock()
        private var lines: [String] = []
        private var partial = ""
        var timedOut = false

        func append(_ chunk: Data) {
            guard !chunk.isEmpty else { return }
            lock.lock()
            partial += String(decoding: chunk, as: UTF8.self)
            while let nl = partial.firstIndex(of: "\n") {
                let line = String(partial[..<nl]).replacingOccurrences(of: "\r", with: "")
                lines.append(line)
                if lines.count > 400 { lines.removeFirst(lines.count - 400) }
                partial = String(partial[partial.index(after: nl)...])
            }
            lock.unlock()
        }

        func finish() -> [String] {
            lock.lock()
            if !partial.isEmpty { lines.append(partial); partial = "" }
            let out = Array(lines.suffix(40))
            lock.unlock()
            return out
        }
    }

    private func runBlocking(_ command: String, timeout: TimeInterval?, log: ((String) -> Void)?) throws -> SidecarResult {
        let start = Date()
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/bin/bash")
        process.arguments = ["-c", "source tools/env.sh && \(command)"]
        process.currentDirectoryURL = root
        let pipe = Pipe()
        process.standardOutput = pipe
        process.standardError = pipe

        let buffer = Buffer()
        let group = DispatchGroup()
        group.enter()
        DispatchQueue.global(qos: .utility).async {
            let handle = pipe.fileHandleForReading
            while true {
                let data = handle.availableData
                if data.isEmpty { break }
                buffer.append(data)
                if let log { for line in String(decoding: data, as: UTF8.self).split(separator: "\n", omittingEmptySubsequences: false) where !line.isEmpty { log(String(line)) } }
            }
            group.leave()
        }

        // Forward SIGINT to the child for the duration of the command.
        let sig = DispatchSource.makeSignalSource(signal: SIGINT, queue: .global())
        signal(SIGINT, SIG_IGN)
        sig.setEventHandler { [weak process] in process?.interrupt() }
        sig.resume()

        lock.lock(); current = process; interrupted = false; lock.unlock()
        do { try process.run() } catch {
            sig.cancel()
            lock.lock(); current = nil; lock.unlock()
            throw error
        }

        var timeoutItem: DispatchWorkItem?
        if let timeout {
            let item = DispatchWorkItem {
                buffer.timedOut = true
                if process.isRunning { process.terminate() }
                DispatchQueue.global().asyncAfter(deadline: .now() + 2) {
                    if process.isRunning { kill(process.processIdentifier, SIGKILL) }
                }
            }
            timeoutItem = item
            DispatchQueue.global().asyncAfter(deadline: .now() + timeout, execute: item)
        }

        process.waitUntilExit()
        timeoutItem?.cancel()
        _ = group.wait(timeout: .now() + 3)
        sig.cancel()
        let wasInterrupted: Bool
        lock.lock(); current = nil; wasInterrupted = interrupted; lock.unlock()
        let tail = buffer.finish()
        return SidecarResult(exitCode: wasInterrupted ? 130 : process.terminationStatus,
                             tail: tail, timedOut: buffer.timedOut,
                             durationS: Date().timeIntervalSince(start))
    }
}
