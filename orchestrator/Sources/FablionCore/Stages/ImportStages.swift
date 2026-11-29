import Foundation

// MARK: - Codable shapes used by the import validators

struct FactsFile: Codable, Sendable {
    struct Fact: Codable, Sendable {
        var id: String
        var claim: String
        var sources: [String]
        var confidence: String
        var conflicts: [String]?
    }
    struct Source: Codable, Sendable { var url: String; var title: String }
    var topic: String
    var facts: [Fact]
    var sources: [Source]
}

struct ScriptLine: Codable, Sendable {
    var line: Int
    var beat: String
    var text: String
    var meaning: String
    var picture: String
}

struct ScriptMeta: Codable, Sendable {
    var script_sha256: String
    var rubric: [String: Int]?
    var notes: [String]?
}

struct VoiceLine: Codable, Sendable {
    var i: Int
    var a: Double
    var b: Double
    var trim: Double?
    var text: String
}

struct TTSParams: Codable, Sendable {
    var provider: String
    var model: String
    var speaker: String
    var pace: Double
}

struct WordTiming: Codable, Sendable {
    var line: Int
    var w: String
    var s: Double
    var e: Double
    var id: String?
    var sFrame: Int?
    var eFrame: Int?
    enum CodingKeys: String, CodingKey {
        case line, w, s, e, id
        case sFrame = "s_frame"
        case eFrame = "e_frame"
    }
}

struct Clock: Codable, Sendable {
    var fps: Int
    var total: Int
    var voiceSeconds: Double
    enum CodingKeys: String, CodingKey { case fps, total; case voiceSeconds = "voice_seconds" }
}

func decodeFile<T: Decodable>(_ type: T.Type, _ relative: String, _ ctx: StageContext) throws -> T {
    let url = ctx.url(relative)
    guard FileManager.default.fileExists(atPath: url.path) else { throw StageError.validation("missing \(relative)") }
    do {
        return try JSONDecoder().decode(T.self, from: Data(contentsOf: url))
    } catch {
        throw StageError.badJSON(relative, "\(error)")
    }
}

// MARK: - S0

public struct DoctorStage: Stage {
    public let id = "S0"
    public let title = "Doctor"
    public init() {}
    public func config(_ project: Project, _ paths: Paths) -> JSONValue { .object(["quick": .bool(true)]) }
    public func outputs(_ project: Project, _ paths: Paths) -> [URL] { [] }
    public func run(_ ctx: StageContext) async throws {
        try await ctx.sh("bash tools/check.sh quick", timeout: 600)
    }
}

// MARK: - S1–S4 (generated for new projects, imported for Pisa/plaza)

func fablionBinary() -> String {
    URL(fileURLWithPath: ProcessInfo.processInfo.arguments[0]).standardizedFileURL.path
}

private func engineDoc(_ rel: String, _ paths: Paths) -> URL { paths.repoRoot.appendingPathComponent(rel) }

public struct FactsStage: Stage {
    public let id = "S1"
    public let title = "Research facts"
    public init() {}
    public func config(_ project: Project, _ paths: Paths) -> JSONValue {
        .object(["validator": .string("ajv-2020-1"), "mode": .string(project.source == "generated" ? "generated" : "imported")])
    }
    public func inputs(_ project: Project, _ paths: Paths) throws -> [URL] {
        if project.source == "generated" {
            return [projectURL(project, "project.json"), projectURL(project, "idea.txt"),
                    engineDoc("config/models.json", paths), engineDoc("schemas/topics.schema.json", paths),
                    engineDoc("prompts/topics.md", paths), engineDoc("prompts/facts_extract.md", paths),
                    engineDoc("prompts/facts_check.md", paths), engineDoc("schemas/facts.schema.json", paths)]
        }
        return [projectURL(project, "01_research/facts.json")]
    }
    public func outputs(_ project: Project, _ paths: Paths) -> [URL] {
        if project.source == "generated" {
            return ["01_research/topics.json", "01_research/topic.json", "01_research/facts.json"].map { projectURL(project, $0) }
        }
        return [projectURL(project, "01_research/facts.json")]
    }
    public func run(_ ctx: StageContext) async throws {
        if ctx.project.source == "generated" {
            if !ctx.exists("01_research/topics.json") {
                try await ctx.sh("\"\(fablionBinary())\" ai topics \"\(ctx.projectRoot.path)\"", timeout: 600)
                throw StageError.gate("S1 gate: run `fablion pick \(ctx.project.id) topic <n>` and re-run.")
            }
            if !ctx.exists("01_research/topic.json") {
                throw StageError.gate("S1 gate: run `fablion pick \(ctx.project.id) topic <n>` and re-run.")
            }
            try await ctx.sh("\"\(fablionBinary())\" ai facts \"\(ctx.projectRoot.path)\"", timeout: 900)
        }
        try await ctx.sh("node engine/scripts/validate.mjs \"\(ctx.projectRoot.path)\"", timeout: 120)
        let facts: FactsFile = try decodeFile(FactsFile.self, "01_research/facts.json", ctx)
        guard !facts.topic.isEmpty, !facts.facts.isEmpty else { throw StageError.validation("facts topic and list are required") }
        for f in facts.facts {
            guard !f.claim.isEmpty, !f.sources.isEmpty else { throw StageError.validation("fact \(f.id) needs a claim and source") }
            guard f.sources.allSatisfy({ $0.hasPrefix("http") }) else { throw StageError.validation("fact \(f.id) has a non-URL source") }
            guard ["high", "medium", "low"].contains(f.confidence) else { throw StageError.validation("fact \(f.id) confidence") }
        }
        ctx.log("facts: \(facts.facts.count) claims, \(facts.sources.count) sources")
    }
}

public struct ScriptStage: Stage {
    public let id = "S2"
    public let title = "Script"
    public init() {}
    public func config(_ project: Project, _ paths: Paths) -> JSONValue {
        .object(["validator": .string("ajv-2020-1"), "mode": .string(project.source == "generated" ? "generated" : "imported")])
    }
    public func inputs(_ project: Project, _ paths: Paths) throws -> [URL] {
        if project.source == "generated" {
            return [projectURL(project, "project.json"), projectURL(project, "01_research/facts.json"),
                    engineDoc("config/models.json", paths), engineDoc("config/voice.json", paths),
                    engineDoc("docs/catalog.json", paths), engineDoc("prompts/script.md", paths),
                    engineDoc("prompts/script_review.md", paths), engineDoc("schemas/script.schema.json", paths)]
        }
        return [projectURL(project, "02_script/script.json")]
    }
    public func outputs(_ project: Project, _ paths: Paths) -> [URL] {
        if project.source == "generated" {
            return ["02_script/script.json", "02_script/APPROVED"].map { projectURL(project, $0) }
        }
        return [projectURL(project, "02_script/script.json")]
    }
    public func run(_ ctx: StageContext) async throws {
        if ctx.project.source == "generated" {
            if !ctx.exists("02_script/script.json") {
                try await ctx.sh("\"\(fablionBinary())\" ai script \"\(ctx.projectRoot.path)\"", timeout: 1800)
            }
            let approval = (try? String(contentsOf: ctx.url("02_script/APPROVED"), encoding: .utf8))?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            let hash = ctx.stageHashes["S2"] ?? ""
            guard !approval.isEmpty, approval == hash else {
                throw StageError.gate("S2 gate: review 02_script/script.json, then run `fablion approve \(ctx.project.id) script`.")
            }
        }
        try await ctx.sh("node engine/scripts/validate.mjs \"\(ctx.projectRoot.path)\"", timeout: 120)
        let lines: [ScriptLine] = try decodeFile([ScriptLine].self, "02_script/script.json", ctx)
        guard (6...8).contains(lines.count) else { throw StageError.validation("script needs 6-8 lines") }
        guard lines.map(\.line) == Array(0..<lines.count) else { throw StageError.validation("script line numbers must be 0..n-1") }
        for l in lines where l.text.isEmpty || l.beat.isEmpty || l.meaning.isEmpty || l.picture.isEmpty {
            throw StageError.validation("line \(l.line) has an empty field")
        }
        if ctx.exists("02_script/script.meta.json") {
            let meta: ScriptMeta = try decodeFile(ScriptMeta.self, "02_script/script.meta.json", ctx)
            let current = try Hasher.sha256(file: ctx.url("02_script/script.json"))
            guard meta.script_sha256 == current else {
                throw StageError.validation("02_script/script.meta.json is stale; run `fablion ai rubric \(ctx.project.id)`")
            }
        }
        ctx.log("script: \(lines.count) lines")
    }
}

public struct VoiceStage: Stage {
    public let id = "S3"
    public let title = "Voice"
    public init() {}
    public func config(_ project: Project, _ paths: Paths) -> JSONValue {
        .object(["validator": .string("ajv-2020-1"), "mode": .string(project.source == "generated" ? "generated" : "imported")])
    }
    public func inputs(_ project: Project, _ paths: Paths) throws -> [URL] {
        if project.source == "generated" {
            return [projectURL(project, "02_script/script.json"), projectURL(project, "02_script/APPROVED"),
                    engineDoc("config/models.json", paths), engineDoc("config/voice.json", paths),
                    engineDoc("audio/runtime/voice.py", paths), engineDoc("audio/runtime/asr_check.py", paths)]
        }
        return ["03_voice/voice.wav", "03_voice/lines.json", "03_voice/tts_params.json", "02_script/script.json"].map { projectURL(project, $0) }
    }
    public func outputs(_ project: Project, _ paths: Paths) -> [URL] {
        ["03_voice/voice.wav", "03_voice/lines.json", "03_voice/lines.txt", "03_voice/tts_params.json", "03_voice/asr_check.json"].map { projectURL(project, $0) }
    }
    public func run(_ ctx: StageContext) async throws {
        if ctx.project.source == "generated" {
            try await ctx.sh("PYTHONPATH=\"\(ctx.paths.repoRoot.path)\" \"$PY\" -m audio.runtime voice \"\(ctx.projectRoot.path)\"", timeout: 1200)
            var check = try await ctx.sh("PYTHONPATH=\"\(ctx.paths.repoRoot.path)\" \"$PY\" -m audio.runtime asr \"\(ctx.projectRoot.path)\"", timeout: 900)
            func minScore(_ r: SidecarResult) -> Double? {
                let raw = r.tail.joined(separator: "\n")
                guard let obj = try? JSONSerialization.jsonObject(with: Data(raw.utf8)) as? [String: Any] else { return nil }
                return obj["min"] as? Double
            }
            if let m = minScore(check), m < 0.80 {
                ctx.log("ASR min \(m); re-synthesizing once")
                try await ctx.sh("PYTHONPATH=\"\(ctx.paths.repoRoot.path)\" \"$PY\" -m audio.runtime voice \"\(ctx.projectRoot.path)\"", timeout: 1200)
                check = try await ctx.sh("PYTHONPATH=\"\(ctx.paths.repoRoot.path)\" \"$PY\" -m audio.runtime asr \"\(ctx.projectRoot.path)\"", timeout: 900)
            }
            if let m = minScore(check), m < 0.70 { throw StageError.validation("ASR line similarity \(m) below 0.70") }
        }
        try await ctx.sh("node engine/scripts/validate.mjs \"\(ctx.projectRoot.path)\"", timeout: 120)
        let lines: [VoiceLine] = try decodeFile([VoiceLine].self, "03_voice/lines.json", ctx)
        let tts: TTSParams = try decodeFile(TTSParams.self, "03_voice/tts_params.json", ctx)
        let script: [ScriptLine] = try decodeFile([ScriptLine].self, "02_script/script.json", ctx)
        guard tts.provider == "sarvam", tts.pace >= 1.0, tts.pace <= 1.25 else { throw StageError.validation("tts pace must be 1.0...1.25") }
        guard lines.count == script.count else { throw StageError.validation("voice lines and script length differ") }
        for (i, line) in lines.enumerated() {
            guard line.text == script[i].text else { throw StageError.validation("voice line \(i) text does not match the script") }
            guard line.b > line.a else { throw StageError.validation("voice line \(i) has b <= a") }
        }
        let attrs = try FileManager.default.attributesOfItem(atPath: ctx.url("03_voice/voice.wav").path)
        let size = (attrs[.size] as? NSNumber)?.intValue ?? 0
        guard size > 0 else { throw StageError.validation("voice.wav is empty") }
        ctx.log("voice: \(lines.count) lines, \(tts.speaker), pace \(tts.pace)")
    }
}

public struct TimingStage: Stage {
    public let id = "S4"
    public let title = "Word timings"
    public init() {}
    public func config(_ project: Project, _ paths: Paths) -> JSONValue {
        .object(["validator": .string("ajv-2020-1"), "mode": .string(project.source == "generated" ? "generated" : "imported")])
    }
    public func inputs(_ project: Project, _ paths: Paths) throws -> [URL] {
        if project.source == "generated" {
            return [projectURL(project, "03_voice/voice.wav"), projectURL(project, "03_voice/lines.json"),
                    projectURL(project, "02_script/script.json"), engineDoc("audio/runtime/timing.py", paths)]
        }
        return ["04_timing/words.json", "04_timing/clock.json", "02_script/script.json"].map { projectURL(project, $0) }
    }
    public func outputs(_ project: Project, _ paths: Paths) -> [URL] {
        ["04_timing/words.json", "04_timing/clock.json"].map { projectURL(project, $0) }
    }
    public func run(_ ctx: StageContext) async throws {
        if ctx.project.source == "generated" {
            try await ctx.sh("PYTHONPATH=\"\(ctx.paths.repoRoot.path)\" \"$PY\" -m audio.runtime timing \"\(ctx.projectRoot.path)\"", timeout: 1200)
        }
        try await ctx.sh("node engine/scripts/validate.mjs \"\(ctx.projectRoot.path)\"", timeout: 120)
        let words: [WordTiming] = try decodeFile([WordTiming].self, "04_timing/words.json", ctx)
        let clock: Clock = try decodeFile(Clock.self, "04_timing/clock.json", ctx)
        let script: [ScriptLine] = try decodeFile([ScriptLine].self, "02_script/script.json", ctx)
        guard clock.fps > 0, clock.total > 0, clock.voiceSeconds > 0 else { throw StageError.validation("clock values") }
        let expected = Int(ceil(clock.voiceSeconds * Double(clock.fps)))
        guard abs(clock.total - expected) <= 1 else { throw StageError.validation("clock total \(clock.total) != ceil(voice*fps) \(expected)") }
        guard !words.isEmpty else { throw StageError.validation("words.json is empty") }
        for w in words {
            guard w.line >= 0, w.line < script.count, !w.w.isEmpty, w.e >= w.s else { throw StageError.validation("bad word timing \(w.w)") }
        }
        ctx.log("timing: \(words.count) words, \(clock.total) frames at \(clock.fps) fps")
    }
}

// MARK: - S5–S7 (authored in the engine until Phase 3)

public struct ImportedCompositionStage: Stage {
    public let id: String
    public let title: String
    public let file: String
    public var source: String? { "imported" }
    public init(id: String, title: String, file: String) { self.id = id; self.title = title; self.file = file }
    public func config(_ project: Project, _ paths: Paths) -> JSONValue { .object(["file": .string(file), "validator": .int(1)]) }
    public func inputs(_ project: Project, _ paths: Paths) throws -> [URL] { [compositionDir(project, paths)] }
    public func outputs(_ project: Project, _ paths: Paths) -> [URL] { [compositionDir(project, paths)] }
    public func run(_ ctx: StageContext) async throws {
        let dir = compositionDir(ctx.project, ctx.paths)
        guard FileManager.default.fileExists(atPath: dir.path) else { throw StageError.validation("missing \(dir.path)") }
        ctx.log("imported \(file) from \(dir.path)")
    }
}

func projectURL(_ project: Project, _ relative: String) -> URL {
    project.root.appendingPathComponent(relative)
}

func compositionDir(_ project: Project, _ paths: Paths) -> URL {
    paths.engine.appendingPathComponent("src/videos/\(project.compositionDir)")
}
