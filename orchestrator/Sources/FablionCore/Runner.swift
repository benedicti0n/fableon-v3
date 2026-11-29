import Foundation

public struct RunRow: Sendable {
    public let id: String
    public let title: String
    public let result: String // cached | ran | failed | skipped
    public let durationS: Double
    public let hash: String

    public init(id: String, title: String, result: String, durationS: Double, hash: String) {
        self.id = id
        self.title = title
        self.result = result
        self.durationS = durationS
        self.hash = hash
    }
}

public enum RunEvent: Sendable {
    case stageStarted(id: String, title: String)
    case log(id: String, line: String)
    case stageFinished(id: String, result: String, durationS: Double)
    case stageFailed(id: String, message: String)
}

public struct RunSummary: Sendable {
    public let rows: [RunRow]
    public let totalSeconds: Double
}

public enum RunError: Error, CustomStringConvertible {
    case notApproved(String)
    case stageFailed(String, String)

    public var description: String {
        switch self {
        case .notApproved(let id): return "stage \(id) is not approved"
        case .stageFailed(let id, let message): return "stage \(id) failed: \(message)"
        }
    }
}

private final class LogSink: @unchecked Sendable {
    private let lock = NSLock()
    private let handle: FileHandle
    private let echo: Bool

    init(url: URL, echo: Bool) throws {
        FileManager.default.createFile(atPath: url.path, contents: nil)
        self.handle = try FileHandle(forWritingTo: url)
        self.echo = echo
    }

    func write(_ line: String) {
        lock.lock()
        handle.write(Data((line + "\n").utf8))
        if echo { print(line) }
        lock.unlock()
    }

    func close() { try? handle.close() }
}

public final class Runner {
    public let projectRoot: URL
    public let paths: Paths
    public let stages: [Stage]
    public let selection: StageSelection
    public var echo = true
    public var onEvent: ((RunEvent) -> Void)?

    public init(projectRoot: URL, paths: Paths, stages: [Stage], selection: StageSelection) {
        self.projectRoot = projectRoot.standardizedFileURL
        self.paths = paths
        self.stages = stages
        self.selection = selection
    }

    private func relative(_ url: URL) -> String {
        let root = projectRoot.path
        let path = url.standardizedFileURL.path
        return path.hasPrefix(root) ? String(path.dropFirst(root.count + 1)) : path
    }

    private func outputsExist(_ stage: Stage, _ project: Project) -> Bool {
        stage.outputs(project, paths).allSatisfy { FileManager.default.fileExists(atPath: $0.path) }
    }

    private func usageEntries() -> [LLMUsage] {
        let url = projectRoot.appendingPathComponent("llm/usage.json")
        guard let data = try? Data(contentsOf: url) else { return [] }
        return (try? JSONDecoder().decode([LLMUsage].self, from: data)) ?? []
    }

    private func hash(for stage: Stage, project: Project, engine: String, audio: String) throws -> String {
        let inputs = try stage.inputs(project, paths)
        return try Hasher.stageHash(id: stage.id, version: stage.version, inputs: inputs,
                                    config: stage.config(project, paths),
                                    engine: stage.engineScoped ? engine : "",
                                    audio: stage.audioScoped ? audio : "")
    }

    public func run() async throws -> RunSummary {
        let project = try Project.load(projectRoot)
        let manifest = try ManifestStore(projectRoot: projectRoot)
        let graph = try StageGraph(stages)
        let selected = try graph.select(selection)
        let engineVersion = try Hasher.engineVersion(paths)
        let audioVersion = try Hasher.audioVersion(paths)
        let started = Date()

        var hashes: [String: String] = [:]
        var rows: [RunRow] = []
        let sidecar = Sidecar(root: paths.repoRoot)

        func ensureHash(_ stage: Stage) throws -> String {
            if let h = hashes[stage.id] { return h }
            for dep in stage.dependencies {
                guard let d = graph.stage(dep) else { throw StageGraphError.unknownStage(dep) }
                _ = try ensureHash(d)
            }
            let h = try hash(for: stage, project: project, engine: engineVersion, audio: audioVersion)
            hashes[stage.id] = h
            return h
        }

        for stage in selected {
            let inputHash = try ensureHash(stage)
            let record = manifest.record(stage.id)
            let cached = stage.id != "S0" && !selection.force.contains(stage.id)
                && record?.status == .done && record?.inputHash == inputHash && outputsExist(stage, project)
            if cached {
                if echo { print("cached  \(stage.id)  \(stage.title)") }
                onEvent?(.stageFinished(id: stage.id, result: "cached", durationS: 0))
                rows.append(RunRow(id: stage.id, title: stage.title, result: "cached", durationS: 0, hash: inputHash))
                continue
            }

            let logRelative = "logs/\(stage.id).log"
            let logURL = projectRoot.appendingPathComponent(logRelative)
            try? FileManager.default.createDirectory(at: logURL.deletingLastPathComponent(), withIntermediateDirectories: true)
            onEvent?(.stageStarted(id: stage.id, title: stage.title))
            let sink = try LogSink(url: logURL, echo: echo)
            let t0 = Date()
            let callsBefore = usageEntries().count
            try manifest.set(stage.id, StageRecord(status: .running, inputHash: inputHash,
                                                   startedAt: ISOTime.now(), logPath: logRelative))
            let ctx = StageContext(project: project, projectRoot: projectRoot, paths: paths, sidecar: sidecar,
                                   inputHash: inputHash, stageHashes: hashes,
                                   log: { line in
                                       sink.write(line)
                                       self.onEvent?(.log(id: stage.id, line: line))
                                   })
            do {
                try await stage.run(ctx)
            } catch {
                let duration = Date().timeIntervalSince(t0)
                sink.write("FAILED: \(error)")
                sink.close()
                let tail = (try? String(contentsOf: logURL, encoding: .utf8))?
                    .split(separator: "\n").suffix(40).joined(separator: "\n") ?? "\(error)"
                try? manifest.set(stage.id, StageRecord(status: .failed, inputHash: inputHash, outputs: [],
                                                        startedAt: ISOTime.now(), finishedAt: ISOTime.now(),
                                                        durationS: duration, logPath: logRelative,
                                                        error: String(tail)))
                rows.append(RunRow(id: stage.id, title: stage.title, result: "failed", durationS: duration, hash: inputHash))
                print("FAILED  \(stage.id)  \(stage.title)")
                onEvent?(.stageFailed(id: stage.id, message: "\(error)"))
                if case StageError.notApproved = error { throw RunError.notApproved(stage.id) }
                if case StageError.gate = error { throw RunError.notApproved(stage.id) }
                throw RunError.stageFailed(stage.id, "\(error)")
            }
            let duration = Date().timeIntervalSince(t0)
            sink.close()
            let outs = stage.outputs(project, paths).map(relative)
            let missing = stage.outputs(project, paths).first { !FileManager.default.fileExists(atPath: $0.path) }
            if let missing {
                try? manifest.set(stage.id, StageRecord(status: .failed, inputHash: inputHash, outputs: outs,
                                                        startedAt: ISOTime.now(), finishedAt: ISOTime.now(),
                                                        durationS: duration, logPath: logRelative,
                                                        error: "missing output: \(missing.path)"))
                rows.append(RunRow(id: stage.id, title: stage.title, result: "failed", durationS: duration, hash: inputHash))
                throw RunError.stageFailed(stage.id, "missing output: \(missing.path)")
            }
            let calls = Array(usageEntries().dropFirst(callsBefore))
            try manifest.set(stage.id, StageRecord(status: .done, inputHash: inputHash, outputs: outs,
                                                   startedAt: ISOTime.now(), finishedAt: ISOTime.now(),
                                                   durationS: duration, logPath: logRelative,
                                                   source: stage.source ?? record?.source,
                                                   usage: calls.isEmpty ? record?.usage : calls))
            if echo { print("ran     \(stage.id)  \(stage.title)  \(String(format: "%.1f", duration))s") }
            onEvent?(.stageFinished(id: stage.id, result: "ran", durationS: duration))
            rows.append(RunRow(id: stage.id, title: stage.title, result: "ran", durationS: duration, hash: inputHash))
        }
        return RunSummary(rows: rows, totalSeconds: Date().timeIntervalSince(started))
    }
}
