import Foundation

public enum StageError: Error, CustomStringConvertible {
    case notApproved(String)
    case badJSON(String, String)
    case validation(String)
    case command(String, Int32, [String])
    case timeout(String)
    case missingOutput(String)
    case gate(String)

    public var description: String {
        switch self {
        case .notApproved(let id): return "stage \(id) is not approved (run `fablion approve <project> look`)"
        case .badJSON(let p, let m): return "invalid JSON in \(p): \(m)"
        case .validation(let m): return "validation failed: \(m)"
        case .command(let c, let code, let tail): return "command failed (\(code)): \(c)\n" + tail.joined(separator: "\n")
        case .timeout(let c): return "command timed out: \(c)"
        case .missingOutput(let p): return "missing output: \(p)"
        case .gate(let m): return m
        }
    }
}

public struct StageContext: Sendable {
    public let project: Project
    public let projectRoot: URL
    public let paths: Paths
    public let sidecar: Sidecar
    public let inputHash: String
    public let stageHashes: [String: String]
    public let log: @Sendable (String) -> Void

    public init(project: Project, projectRoot: URL, paths: Paths, sidecar: Sidecar,
                inputHash: String, stageHashes: [String: String], log: @escaping @Sendable (String) -> Void) {
        self.project = project
        self.projectRoot = projectRoot
        self.paths = paths
        self.sidecar = sidecar
        self.inputHash = inputHash
        self.stageHashes = stageHashes
        self.log = log
    }

    @discardableResult
    public func sh(_ command: String, timeout: TimeInterval? = nil) async throws -> SidecarResult {
        log("$ " + command)
        let result = try await sidecar.run(command, timeout: timeout) { [log] line in log(line) }
        if result.timedOut { throw StageError.timeout(command) }
        if result.exitCode != 0 {
            throw StageError.command(command, result.exitCode, result.tail)
        }
        return result
    }

    public func url(_ relative: String) -> URL { projectRoot.appendingPathComponent(relative) }
    public func exists(_ relative: String) -> Bool { FileManager.default.fileExists(atPath: url(relative).path) }
    public func readJSON(_ relative: String) throws -> JSONValue {
        let data = try Data(contentsOf: url(relative))
        do { return try JSONDecoder().decode(JSONValue.self, from: data) }
        catch { throw StageError.badJSON(relative, "\(error)") }
    }
}

public protocol Stage: Sendable {
    var id: String { get }
    var title: String { get }
    var dependencies: [String] { get }
    var version: String { get }
    var source: String? { get }
    var engineScoped: Bool { get }
    var audioScoped: Bool { get }
    func inputs(_ project: Project, _ paths: Paths) throws -> [URL]
    func config(_ project: Project, _ paths: Paths) -> JSONValue
    func outputs(_ project: Project, _ paths: Paths) -> [URL]
    func run(_ ctx: StageContext) async throws
}

public extension Stage {
    var dependencies: [String] { [] }
    var version: String { "1" }
    var source: String? { nil }
    var engineScoped: Bool { false }
    var audioScoped: Bool { false }
    func inputs(_ project: Project, _ paths: Paths) throws -> [URL] { [] }
    func config(_ project: Project, _ paths: Paths) -> JSONValue { .object([:]) }
}
