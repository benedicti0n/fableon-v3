import Foundation
import CryptoKit

public enum Hasher {
    private static let chunk = 1024 * 1024
    private static let skipNames: Set<String> = ["__pycache__", ".DS_Store", ".git", "node_modules"]
    private static let skipExt: Set<String> = ["pyc"]

    public static func sha256(file: URL) throws -> String {
        var hasher = SHA256()
        let handle = try FileHandle(forReadingFrom: file)
        defer { try? handle.close() }
        while true {
            let data = try handle.read(upToCount: chunk) ?? Data()
            if data.isEmpty { break }
            hasher.update(data: data)
        }
        return hasher.finalize().map { String(format: "%02x", $0) }.joined()
    }

    public static func sha256(string: String) -> String {
        SHA256.hash(data: Data(string.utf8)).map { String(format: "%02x", $0) }.joined()
    }

    private static func expand(_ url: URL) throws -> [URL] {
        var isDir: ObjCBool = false
        guard FileManager.default.fileExists(atPath: url.path, isDirectory: &isDir) else {
            throw ProjectError.missing(url.path)
        }
        if !isDir.boolValue { return [url] }
        var out: [URL] = []
        let e = FileManager.default.enumerator(at: url, includingPropertiesForKeys: [.isDirectoryKey], options: [.skipsHiddenFiles])
        while let item = e?.nextObject() as? URL {
            let name = item.lastPathComponent
            if skipNames.contains(name) { e?.skipDescendants(); continue }
            if skipExt.contains(item.pathExtension) { continue }
            let v = try item.resourceValues(forKeys: [.isDirectoryKey])
            if v.isDirectory == true { continue }
            out.append(item)
        }
        return out
    }

    public static func hash(files: [URL], base: URL? = nil) throws -> String {
        let all = try files.flatMap { try expand($0) }
        let basePath = base?.standardizedFileURL.path ?? ""
        let sorted = all.sorted { $0.standardizedFileURL.path < $1.standardizedFileURL.path }
        var hasher = SHA256()
        for file in sorted {
            var rel = file.standardizedFileURL.path
            if !basePath.isEmpty, rel.hasPrefix(basePath) { rel = String(rel.dropFirst(basePath.count)) }
            hasher.update(data: Data(rel.utf8))
            hasher.update(data: Data([0]))
            let handle = try FileHandle(forReadingFrom: file)
            defer { try? handle.close() }
            while true {
                let data = try handle.read(upToCount: chunk) ?? Data()
                if data.isEmpty { break }
                hasher.update(data: data)
            }
            hasher.update(data: Data([0]))
        }
        return hasher.finalize().map { String(format: "%02x", $0) }.joined()
    }

    public static func directory(_ dir: URL) throws -> String {
        let files = try expand(dir)
        return try hash(files: files, base: dir)
    }

    public static func engineVersion(_ paths: Paths) throws -> String {
        let src = paths.engine.appendingPathComponent("src")
        let lock = paths.engine.appendingPathComponent("package-lock.json")
        var files = try expand(src)
        if FileManager.default.fileExists(atPath: lock.path) { files.append(lock) }
        return try hash(files: files, base: paths.repoRoot)
    }

    public static func audioVersion(_ paths: Paths) throws -> String {
        let lib = try expand(paths.audioLib)
        let runtime = try expand(paths.repoRoot.appendingPathComponent("audio/runtime"))
        return try hash(files: lib + runtime, base: paths.repoRoot)
    }

    public static func stageHash(id: String, version: String, inputs: [URL], config: JSONValue,
                                 engine: String, audio: String) throws -> String {
        let inputHashes: [JSONValue] = try inputs.map { url in
            let h = try hash(files: [url], base: nil)
            return .array([.string(url.standardizedFileURL.path), .string(h)])
        }
        let value = JSONValue.object([
            "id": .string(id),
            "version": .string(version),
            "engine": .string(engine),
            "audio": .string(audio),
            "inputs": .array(inputHashes),
            "config": config,
        ])
        return sha256(string: value.canonicalString())
    }
}
