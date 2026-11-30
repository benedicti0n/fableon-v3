import ArgumentParser
import FablionCore
import Foundation
import Darwin

func projectURL(_ path: String) -> URL {
    if path.hasPrefix("/") { return URL(fileURLWithPath: path).standardizedFileURL }
    return URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
        .appendingPathComponent(path).standardizedFileURL
}

@main
struct Fablion: AsyncParsableCommand {
    static let configuration = CommandConfiguration(
        commandName: "fablion",
        abstract: "Stage orchestrator for Fablion V3 films.",
        subcommands: [Doctor.self, Keys.self, Profile.self, NewProject.self, Pick.self, AI.self, Variant.self, Compare.self, Provenance.self, Status.self, Run.self, Approve.self, Stills.self, Clean.self]
    )
}

struct Doctor: AsyncParsableCommand {
    static let configuration = CommandConfiguration(abstract: "Run the environment/engine quick checks.")
    func run() async throws {
        let paths = try Paths.detect()
        let known = Secrets.ids()
        print("keys: \(known.isEmpty ? "none" : known.joined(separator: ", "))")
        if let cfg = try? ModelRouting.loadConfig(paths) {
            let issues = (try? ModelRouting.check(cfg.defaultProfile, paths: paths)) ?? ["config unreadable"]
            print("profile: \(cfg.defaultProfile)\(issues.isEmpty ? " OK" : " ISSUES")")
        } else { print("profile: config/models.json missing") }
        let sidecar = Sidecar(root: paths.repoRoot)
        let result = try await sidecar.run("bash tools/check.sh quick") { print($0) }
        if result.exitCode != 0 { Foundation.exit(1) }
    }
}



struct Keys: AsyncParsableCommand {
    static let configuration = CommandConfiguration(
        abstract: "Manage provider API keys in the macOS Keychain (names only are ever printed).",
        subcommands: [KeysSet.self, KeysList.self, KeysTest.self, KeysDelete.self]
    )
}

struct KeysSet: AsyncParsableCommand {
    static let configuration = CommandConfiguration(commandName: "set", abstract: "Store a provider key (no-echo prompt).")
    @Argument var id: String
    func run() async throws {
        guard let raw = getpass("Key for \(id): ") else { throw ValidationError("no input") }
        let value = String(cString: raw).trimmingCharacters(in: .whitespacesAndNewlines)
        guard !value.isEmpty else { throw ValidationError("empty key") }
        try Secrets.set(id, value)
        print("stored key for \(id) (service \(Secrets.service))")
    }
}

struct KeysList: AsyncParsableCommand {
    static let configuration = CommandConfiguration(commandName: "list", abstract: "List key ids (never values).")
    func run() async throws {
        for id in Secrets.ids() { print(id) }
    }
}

struct KeysTest: AsyncParsableCommand {
    static let configuration = CommandConfiguration(commandName: "test", abstract: "Check that a key is present; live provider calls happen in a stage.")
    @Argument var id: String
    func run() async throws {
        guard let key = Secrets.get(id), !key.isEmpty else { throw ValidationError("no key for \(id)") }
        print("key present for \(id) (\(key.count) chars, value hidden)")
    }
}

struct KeysDelete: AsyncParsableCommand {
    static let configuration = CommandConfiguration(commandName: "delete", abstract: "Delete a stored provider key.")
    @Argument var id: String
    func run() async throws {
        print(try Secrets.delete(id) ? "deleted key for \(id)" : "no key for \(id)")
    }
}



struct Profile: AsyncParsableCommand {
    static let configuration = CommandConfiguration(
        abstract: "List, show, check or assign model profiles.",
        subcommands: []
    )
    @Argument(parsing: .remaining) var args: [String] = []

    func run() async throws {
        let paths = try Paths.detect()
        let cfg = try ModelRouting.loadConfig(paths)
        if args.isEmpty || args[0] == "list" {
            for name in ModelRouting.profileNames(paths) {
                print(name + (name == cfg.defaultProfile ? "  (default)" : ""))
            }
            return
        }
        if args[0] == "show", args.count >= 2 {
            let prof = try ModelRouting.loadProfile(paths, args[1])
            print("profile \(prof.name)")
            for task in ModelRouting.tasks {
                if let r = prof.routes[task] { print("\(task): \(r.provider ?? "?")/\(r.model)  temp \(r.temperature)  max \(r.maxTokens)  json \(r.jsonMode)") }
            }
            return
        }
        if args[0] == "check", args.count >= 2 {
            let issues = try ModelRouting.check(args[1], paths: paths)
            if issues.isEmpty { print("profile \(args[1]) OK") }
            else { for i in issues { print("FAIL \(i)") }; Foundation.exit(1) }
            return
        }
        if args.count >= 3, args[1] == "set" {
            let root = projectURL(args[0])
            let url = root.appendingPathComponent("project.json")
            var obj = try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [String: Any] ?? [:]
            obj["ai_profile"] = args[2]
            let data = try JSONSerialization.data(withJSONObject: obj, options: [.prettyPrinted, .sortedKeys])
            try data.write(to: url)
            print("project \(args[0]) ai_profile = \(args[2])")
            return
        }
        print("usage: fablion profile [list|show <name>|check <name>|<project> set <name>]")
        Foundation.exit(2)
    }
}



struct NewProject: AsyncParsableCommand {
    static let configuration = CommandConfiguration(commandName: "new", abstract: "Create a new project skeleton.")
    @Argument var id: String
    @Option(help: "Story idea / brief.") var idea: String
    @Option(help: "Language code (default hi).") var language: String = "hi"
    @Option(help: "Voice provider:speaker (default sarvam:aditya).") var voice: String = "sarvam:aditya"
    @Option(help: "Voice pace.") var pace: Double = 1.12
    @Option(help: "Target seconds.") var target: Int = 32
    @Option(help: "Model profile.") var profile: String = "balanced"

    func run() async throws {
        let root = projectURL("projects/\(id)")
        let fm = FileManager.default
        guard !fm.fileExists(atPath: root.path) else { throw ValidationError("project already exists: projects/\(id)") }
        for d in ["01_research", "02_script", "03_voice", "04_timing", "05_shots", "06_scene", "07_cast", "llm"] {
            try fm.createDirectory(at: root.appendingPathComponent(d), withIntermediateDirectories: true)
        }
        let parts = voice.split(separator: ":", maxSplits: 1).map(String.init)
        let obj: [String: Any] = [
            "id": id, "title": idea, "language": language, "fps": 30,
            "composition": "DataShort", "composition_dir": "pisa", "width": 1080, "height": 1920,
            "review_frames": (0..<8).map { Int(Double(target * 30) * (Double($0) + 0.5) / 8.0) },
            "target_seconds": target,
            "render": ["scale": "1080p", "workers": 1],
            "voice": ["provider": parts.first ?? "sarvam", "model": "bulbul:v3", "speaker": parts.count > 1 ? parts[1] : "aditya", "pace": pace],
            "ai_profile": profile,
        ]
        let data = try JSONSerialization.data(withJSONObject: obj, options: [.prettyPrinted, .sortedKeys])
        try data.write(to: root.appendingPathComponent("project.json"))
        try idea.write(to: root.appendingPathComponent("idea.txt"), atomically: true, encoding: .utf8)
        print("created \(id) (target \(target)s, profile \(profile))")
    }
}

struct Pick: AsyncParsableCommand {
    static let configuration = CommandConfiguration(abstract: "Record a topic pick: fablion pick <id> topic <n>.")
    @Argument var project: String
    @Argument var kind: String
    @Argument var index: Int

    func run() async throws {
        let root = projectURL(project)
        guard kind == "topic" else { throw ValidationError("only 'topic' is supported") }
        let file = root.appendingPathComponent("01_research/topics.json")
        guard let data = try? Data(contentsOf: file), let obj = try JSONSerialization.jsonObject(with: data) as? [String: Any],
              let topics = obj["topics"] as? [[String: Any]], index >= 0, index < topics.count else {
            throw ValidationError("01_research/topics.json missing or index out of range")
        }
        let picked: [String: Any] = ["picked": index, "topic": topics[index], "candidates": topics]
        let out = try JSONSerialization.data(withJSONObject: picked, options: [.prettyPrinted, .sortedKeys])
        try out.write(to: root.appendingPathComponent("01_research/topic.json"))
        print("picked topic \(index): \(topics[index]["title"] ?? "")")
    }
}



struct AI: AsyncParsableCommand {
    static let configuration = CommandConfiguration(abstract: "Run an LLM task against a project.", subcommands: [AITopics.self, AIFacts.self, AIScript.self, AIRubric.self, AIVoice.self, AIVision.self, AIDirector.self, AICritic.self, AIShotLoop.self, AICalibrate.self])
}

struct AITopics: AsyncParsableCommand {
    static let configuration = CommandConfiguration(commandName: "topics", abstract: "Generate 2–3 topic candidates from idea.txt.")
    @Argument var project: String
    func run() async throws {
        let root = projectURL(project)
        let paths = try Paths.detect()
        let idea = (try? String(contentsOf: root.appendingPathComponent("idea.txt"), encoding: .utf8)) ?? ""
        let template = try String(contentsOf: paths.repoRoot.appendingPathComponent("prompts/topics.md"), encoding: .utf8)
        let catalog = (try? String(contentsOf: paths.repoRoot.appendingPathComponent("docs/catalog.json"), encoding: .utf8)) ?? "{}"
        let prompt = template.replacingOccurrences(of: "{{idea}}", with: idea).replacingOccurrences(of: "{{catalog}}", with: catalog)
        let gateway = try LLMGateway(paths: paths, projectRoot: root)
        let result = try await gateway.completeJSON(task: "topics", messages: [LLMMessage(role: "user", text: prompt)],
                                                    schema: "schemas/topics.schema.json", templateHash: LLMGateway.hash(template))
        try FileManager.default.createDirectory(at: root.appendingPathComponent("01_research"), withIntermediateDirectories: true)
        try result.text.write(to: root.appendingPathComponent("01_research/topics.json"), atomically: true, encoding: .utf8)
        print(result.text)
    }
}



struct AIFacts: AsyncParsableCommand {
    static let configuration = CommandConfiguration(commandName: "facts", abstract: "Search the web and produce 01_research/facts.json.")
    @Argument var project: String

    func run() async throws {
        let root = projectURL(project)
        let paths = try Paths.detect()
        let config = try ModelRouting.loadConfig(paths)
        let topicData = try Data(contentsOf: root.appendingPathComponent("01_research/topic.json"))
        guard let topicObj = try JSONSerialization.jsonObject(with: topicData) as? [String: Any],
              let topic = topicObj["topic"] as? [String: Any], let title = topic["title"] as? String else {
            throw ValidationError("01_research/topic.json missing; run fablion pick first")
        }
        let queries = [title, "\(title) cause", "\(title) engineering failure"]
        var results: [SearchResult] = []
        for q in queries {
            do { results += try await WebSearch.tavily(q, config: config) } catch { print("search warning: \(error)") }
        }
        var seen = Set<String>(); results = results.filter { seen.insert($0.url).inserted }
        guard !results.isEmpty else { throw ValidationError("search returned no results") }
        let searchJSON = String(data: try JSONEncoder().encode(results), encoding: .utf8) ?? "[]"
        let extract = try String(contentsOf: paths.repoRoot.appendingPathComponent("prompts/facts_extract.md"), encoding: .utf8)
            .replacingOccurrences(of: "{{topic}}", with: title)
            .replacingOccurrences(of: "{{search}}", with: searchJSON)
        let gw = try LLMGateway(paths: paths, projectRoot: root)
        let first = try await gw.completeJSON(task: "facts_extract", messages: [LLMMessage(role: "user", text: extract)],
                                              schema: "schemas/facts_llm.schema.json", templateHash: LLMGateway.hash(extract))
        let check = try String(contentsOf: paths.repoRoot.appendingPathComponent("prompts/facts_check.md"), encoding: .utf8)
            .replacingOccurrences(of: "{{facts}}", with: first.text)
            .replacingOccurrences(of: "{{search}}", with: searchJSON)
        let second = try await gw.completeJSON(task: "facts_check", messages: [LLMMessage(role: "user", text: check)],
                                               schema: "schemas/facts_llm.schema.json", templateHash: LLMGateway.hash(check))
        guard let obj = try JSONSerialization.jsonObject(with: Data(second.text.utf8)) as? [String: Any],
              let facts = obj["facts"] as? [[String: Any]] else { throw ValidationError("facts JSON missing") }
        let sources = results.map { ["url": $0.url, "title": $0.title] }
        let final: [String: Any] = ["topic": title, "facts": facts, "sources": sources]
        let out = try JSONSerialization.data(withJSONObject: final, options: [.prettyPrinted, .sortedKeys])
        try out.write(to: root.appendingPathComponent("01_research/facts.json"))
        print("facts: \(facts.count), sources: \(sources.count)")
    }
}



struct AIScript: AsyncParsableCommand {
    static let configuration = CommandConfiguration(commandName: "script", abstract: "Write and review 02_script/script.json.")
    @Argument var project: String

    func run() async throws {
        let root = projectURL(project)
        let paths = try Paths.detect()
        let facts = try String(contentsOf: root.appendingPathComponent("01_research/facts.json"), encoding: .utf8)
        let topicData = try Data(contentsOf: root.appendingPathComponent("01_research/topic.json"))
        let topicObj = try JSONSerialization.jsonObject(with: topicData) as? [String: Any]
        let topic = (topicObj?["topic"] as? [String: Any])?["title"] as? String ?? "engineering failure"
        let catalog = (try? String(contentsOf: paths.repoRoot.appendingPathComponent("docs/catalog.json"), encoding: .utf8)) ?? "{}"
        let gw = try LLMGateway(paths: paths, projectRoot: root)
        let budget = Budget.load(repoRoot: paths.repoRoot, projectRoot: root)
        let base = try String(contentsOf: paths.repoRoot.appendingPathComponent("prompts/script.md"), encoding: .utf8)
            .replacingOccurrences(of: "{{topic}}", with: topic)
            .replacingOccurrences(of: "{{facts}}", with: facts)
            .replacingOccurrences(of: "{{catalog}}", with: catalog)
            .replacingOccurrences(of: "{{chars_min}}", with: "\(budget.charsMin)")
            .replacingOccurrences(of: "{{chars_max}}", with: "\(budget.charsMax)")
            .replacingOccurrences(of: "{{target_seconds}}", with: "\(Int(budget.targetSeconds))")
            .replacingOccurrences(of: "{{lines_min}}", with: "\(budget.linesMin)")
            .replacingOccurrences(of: "{{lines_max}}", with: "\(budget.linesMax)")
        var lines: [[String: Any]] = []
        var chars = 0
        for attempt in 0..<3 {
            let prompt = attempt == 0 ? base : base + "\n\nThe previous attempt was \(chars) Devanagari characters. Rewrite it to \(budget.charsMin)-\(budget.charsMax) characters total; keep \(budget.linesMin) lines and add concrete detail, do not pad."
            let first = try await gw.completeJSON(task: "script", messages: [LLMMessage(role: "user", text: prompt)],
                                                  schema: "schemas/script.schema.json", templateHash: LLMGateway.hash(prompt))
            let reviewT = try String(contentsOf: paths.repoRoot.appendingPathComponent("prompts/script_review.md"), encoding: .utf8)
                .replacingOccurrences(of: "{{script}}", with: first.text)
                .replacingOccurrences(of: "{{facts}}", with: facts)
                .replacingOccurrences(of: "{{chars_min}}", with: "\(budget.charsMin)")
                .replacingOccurrences(of: "{{chars_max}}", with: "\(budget.charsMax)")
            let reviewed = try await gw.completeJSON(task: "script_review", messages: [LLMMessage(role: "user", text: reviewT)],
                                                     schema: "schemas/script_review.schema.json", templateHash: LLMGateway.hash(reviewT))
            guard let obj = try JSONSerialization.jsonObject(with: Data(reviewed.text.utf8)) as? [String: Any],
                  let ls = obj["lines"] as? [[String: Any]] else { throw ValidationError("script_review lines missing") }
            lines = ls
            chars = ls.reduce(0) { $0 + (($1["text"] as? String)?.unicodeScalars.count ?? 0) }
            print("script attempt \(attempt + 1): \(ls.count) lines, \(chars) chars")
            if chars >= budget.charsMin && chars <= budget.charsMax { break }
        }
        guard chars >= budget.charsMin && chars <= budget.charsMax else { throw ValidationError("script is \(chars) Hindi code points; target \(budget.charsMin)-\(budget.charsMax)") }
        let out = try JSONSerialization.data(withJSONObject: lines, options: [.prettyPrinted, .sortedKeys])
        try FileManager.default.createDirectory(at: root.appendingPathComponent("02_script"), withIntermediateDirectories: true)
        try out.write(to: root.appendingPathComponent("02_script/script.json"))
        print("wrote 02_script/script.json (\(lines.count) lines, \(chars) chars)")
    }
}





struct AIRubric: AsyncParsableCommand {
    static let configuration = CommandConfiguration(commandName: "rubric", abstract: "Review the approved script and store its rubric in 02_script/script.meta.json.")
    @Argument var project: String
    func run() async throws {
        let root = projectURL(project)
        let paths = try Paths.detect()
        let script = try String(contentsOf: root.appendingPathComponent("02_script/script.json"), encoding: .utf8)
        let facts = try String(contentsOf: root.appendingPathComponent("01_research/facts.json"), encoding: .utf8)
        let budget = Budget.load(repoRoot: paths.repoRoot, projectRoot: root)
        let prompt = try String(contentsOf: paths.repoRoot.appendingPathComponent("prompts/script_review.md"), encoding: .utf8)
            .replacingOccurrences(of: "{{script}}", with: script)
            .replacingOccurrences(of: "{{facts}}", with: facts)
            .replacingOccurrences(of: "{{chars_min}}", with: "\(budget.charsMin)")
            .replacingOccurrences(of: "{{chars_max}}", with: "\(budget.charsMax)")
        let gw = try LLMGateway(paths: paths, projectRoot: root)
        let r = try await gw.completeJSON(task: "script_review", messages: [LLMMessage(role: "user", text: prompt)],
                                          schema: "schemas/script_review.schema.json", templateHash: LLMGateway.hash(prompt))
        guard let obj = try JSONSerialization.jsonObject(with: Data(r.text.utf8)) as? [String: Any],
              let rubric = obj["rubric"] else { throw ValidationError("rubric missing") }
        let notes = obj["notes"] ?? []
        let rubricOut = try JSONSerialization.data(withJSONObject: ["rubric": rubric, "notes": notes], options: [.prettyPrinted, .sortedKeys])
        try rubricOut.write(to: root.appendingPathComponent("02_script/rubric.json"))
        let scriptURL = root.appendingPathComponent("02_script/script.json")
        let meta: [String: Any] = ["script_sha256": try Hasher.sha256(file: scriptURL), "rubric": rubric, "notes": notes]
        let metaOut = try JSONSerialization.data(withJSONObject: meta, options: [.prettyPrinted, .sortedKeys])
        try metaOut.write(to: root.appendingPathComponent("02_script/script.meta.json"))
        print(String(data: metaOut, encoding: .utf8) ?? "")
    }
}

struct AIVoice: AsyncParsableCommand {
    static let configuration = CommandConfiguration(commandName: "voice", abstract: "Synthesize 03_voice/voice.wav with Sarvam.")
    @Argument var project: String
    func run() async throws {
        let root = projectURL(project)
        let paths = try Paths.detect()
        let sidecar = Sidecar(root: paths.repoRoot)
        let r = try await sidecar.run("PYTHONPATH=\"\(paths.repoRoot.path)\" \"$PY\" -m audio.runtime voice \"\(root.path)\"") { print($0) }
        if r.exitCode != 0 { Foundation.exit(1) }
    }
}



struct Variant: AsyncParsableCommand {
    static let configuration = CommandConfiguration(abstract: "Create projects/<id>@<profile> for a model comparison run.")
    @Argument var project: String
    @Option(help: "Model profile.") var profile: String
    @Option(help: "Start stage: S1, S2 or S5.") var from: String = "S1"

    func run() async throws {
        let paths = try Paths.detect()
        let v = try VariantTool.create(repoRoot: paths.repoRoot, project: project, profile: profile, from: from)
        print("variant \(v.directory.lastPathComponent) (profile \(v.profile), from \(v.from))")
    }
}

struct Compare: AsyncParsableCommand {
    static let configuration = CommandConfiguration(abstract: "Compare a project and its variants by cost/time/provenance.")
    @Argument var project: String

    func run() async throws {
        let paths = try Paths.detect()
        let result = try VariantTool.compare(repoRoot: paths.repoRoot, project: project)
        print(result.markdown)
    }
}

struct AIVision: AsyncParsableCommand {
    static let configuration = CommandConfiguration(commandName: "vision", abstract: "One live look_review call on a contact sheet.")
    @Argument var project: String
    @Argument var image: String
    @Flag(help: "Bypass the LLM cache for this call.") var fresh = false
    @Option(help: "What the set piece should look like.") var expect: String?
    @Option(help: "Output report path.") var out: String = "reports/phase5/vision-smoke.json"
    @Option(help: "Model profile override.") var profile: String?
    func run() async throws {
        let root = projectURL(project)
        let paths = try Paths.detect()
        let img = URL(fileURLWithPath: image).standardizedFileURL
        let data = try Data(contentsOf: img)
        var prompt = "You are reviewing a contact sheet of animated frames. Return ONLY JSON: {\"items\":[{\"frame_label\":\"f30\",\"subject\":\"tower and tourists\",\"issues\":[\"short issue\"]}]}. List each visible frame once; issues may be empty. Be concrete and brief."
        if let expect { prompt += " The set piece should read as: \(expect). Report a concrete issue when a frame does not match." }
        let gw = try LLMGateway(paths: paths, projectRoot: root, profile: profile)
        let r = try await gw.completeJSON(task: "look_review", messages: [LLMMessage(role: "user", text: prompt, imagePNG: data)],
                                          schema: "schemas/vision.schema.json", templateHash: LLMGateway.hash(prompt), maxRepairs: 2,
                                          useCache: !fresh)
        let report = ["image": img.lastPathComponent, "result": r.text, "usage": ["model": r.usage.model, "tokens_in": r.usage.tokensIn, "tokens_out": r.usage.tokensOut, "cost_usd": r.usage.costUSD, "latency_s": r.usage.latencyS]] as [String: Any]
        let outURL = paths.repoRoot.appendingPathComponent(out)
        try FileManager.default.createDirectory(at: outURL.deletingLastPathComponent(), withIntermediateDirectories: true)
        let dataOut = try JSONSerialization.data(withJSONObject: report, options: [.prettyPrinted, .sortedKeys])
        try dataOut.write(to: outURL)
        print(String(data: dataOut, encoding: .utf8) ?? "")
    }
}

struct Provenance: AsyncParsableCommand {
    static let configuration = CommandConfiguration(abstract: "Recompute usage costs from current prices and backfill manifest provenance.")
    @Argument var project: String

    func run() async throws {
        let root = projectURL(project)
        let paths = try Paths.detect()
        let cfg = try ModelRouting.loadConfig(paths)
        let usageURL = root.appendingPathComponent("llm/usage.json")
        guard let data = try? Data(contentsOf: usageURL) else {
            print("no \(usageURL.path)")
            return
        }
        guard var list = try? JSONDecoder().decode([LLMUsage].self, from: data) else {
            print("cannot decode \(usageURL.path)")
            return
        }
        for i in list.indices {
            var u = list[i]
            u.stage = ModelRouting.stage(for: u.task)
            if let m = cfg.models[u.model] {
                u.costUSD = u.cached ? 0 : Double(u.tokensIn) / 1_000_000 * m.price.in + Double(u.tokensOut) / 1_000_000 * m.price.out
            }
            list[i] = u
        }
        try JSONEncoder().encode(list).write(to: usageURL, options: .atomic)

        let store = try ManifestStore(projectRoot: root)
        var filled: [String: Int] = [:]
        for id in Set(list.compactMap(\.stage)) {
            guard var record = store.record(id), record.usage == nil else { continue }
            let calls = list.filter { $0.stage == id }
            guard !calls.isEmpty else { continue }
            record.usage = calls
            try store.set(id, record)
            filled[id] = calls.count
        }
        for id in filled.keys.sorted() {
            let calls = filled[id]!
            let cost = list.filter { $0.stage == id }.reduce(0) { $0 + $1.costUSD }
            print("\(id)\t\(calls) call(s)\t" + String(format: "$%.4f", cost))
        }
        if filled.isEmpty { print("manifest provenance already complete") }
    }
}

struct Status: AsyncParsableCommand {
    static let configuration = CommandConfiguration(abstract: "Show stage status for a project.")
    @Argument var project: String
    @Flag(help: "Print one line per LLM call.") var provenance = false

    func run() async throws {
        let root = projectURL(project)
        let paths = try Paths.detect()
        let p = try Project.load(root)
        let store = try ManifestStore(projectRoot: root)
        let graph = try StageGraph(makeStages())
        let hasher = try StageHasher(projectRoot: root, paths: paths)
        print("project \(p.id) — \(p.title)")
        print("stage  status   cached  duration  hash")
        for stage in graph.ordered {
            let record = store.record(stage.id)
            let hash = (try? hasher.hash(stage.id)) ?? ""
            let outputs = stage.outputs(p, paths)
            let cached = stage.id != "S0" && record?.status == .done && record?.inputHash == hash
                && outputs.allSatisfy { FileManager.default.fileExists(atPath: $0.path) }
            let duration = record?.durationS.map { String(format: "%.1fs", $0) } ?? "-"
            print("\(stage.id)\t\(record?.status.rawValue ?? "pending")\t\(cached ? "yes" : "no")\t\(duration)\t\(hash.prefix(8))")
        }
        let records = graph.ordered.compactMap { stage in store.record(stage.id).map { (stage.id, $0) } }
        var manifestUsage: [LLMUsage] = []
        var byStage: [String: (models: Set<String>, tin: Int, tout: Int, cost: Double)] = [:]
        for (stageID, r) in records {
            for u in r.usage ?? [] {
                manifestUsage.append(u)
                var v = byStage[stageID] ?? (Set<String>(), 0, 0, 0)
                v.models.insert(u.model); v.tin += u.tokensIn; v.tout += u.tokensOut; v.cost += u.costUSD
                byStage[stageID] = v
            }
        }
        var legacyCalls: [LLMUsage] = []
        if let data = try? Data(contentsOf: root.appendingPathComponent("llm/usage.json")),
           let list = try? JSONDecoder().decode([LLMUsage].self, from: data) {
            let represented = Set(byStage.keys)
            let extras = list.filter { !represented.contains($0.stage ?? ModelRouting.stage(for: $0.task)) }
            for u in extras {
                legacyCalls.append(u)
                let stage = u.stage ?? ModelRouting.stage(for: u.task)
                var v = byStage[stage] ?? (Set<String>(), 0, 0, 0)
                v.models.insert(u.model); v.tin += u.tokensIn; v.tout += u.tokensOut; v.cost += u.costUSD
                byStage[stage] = v
            }
        }
        if !manifestUsage.isEmpty {
            print("\nAI usage (manifest; unrecorded probes from llm/usage.json)")
            print("stage  model                     tokens in/out   cost")
            var total = 0.0
            for stage in graph.ordered.map(\.id) where byStage[stage] != nil {
                let v = byStage[stage]!
                print("\(stage)\t\(v.models.sorted().joined(separator: ","))\t\(v.tin)/\(v.tout)\t\t" + String(format: "$%.4f", v.cost))
                total += v.cost
            }
            print(String(format: "total  $%.4f", total))
            if provenance {
                print("\nPer-call provenance")
                for (stageID, r) in records {
                    for u in r.usage ?? [] {
                        let cost = u.cached ? "cached" : String(format: "$%.6f", u.costUSD)
                        let latency = String(format: "%.1fs", u.latencyS)
                        var line = "\(stageID)\t\(u.task)\t\(u.provider)/\(u.model)\t\(u.profile)"
                        line += "\t\(u.tokensIn)/\(u.tokensOut)\t\(cost)\t\(latency)\t\(u.promptTemplateHash.prefix(8))"
                        if let from = u.fallbackFrom, !from.isEmpty { line += "\tfallback from \(from)" }
                        print(line)
                    }
                }
                for u in legacyCalls {
                    let stageID = u.stage ?? ModelRouting.stage(for: u.task)
                    let cost = u.cached ? "cached" : String(format: "$%.6f", u.costUSD)
                    print("\(stageID)\t\(u.task)\t\(u.provider)/\(u.model)\t\(u.profile)\t\(u.tokensIn)/\(u.tokensOut)\t\(cost)\t" +
                          String(format: "%.1fs", u.latencyS) + "\t\(u.promptTemplateHash.prefix(8))\t(unrecorded)")
                }
            }
        } else if let data = try? Data(contentsOf: root.appendingPathComponent("llm/usage.json")),
                  let arr = try? JSONDecoder().decode([JSONValue].self, from: data) {
            var legacy: [String: (models: Set<String>, tin: Int, tout: Int, cost: Double)] = [:]
            for e in arr {
                guard let o = e.objectValue, let task = o["task"]?.stringValueForStatus,
                      let model = o["model"]?.stringValueForStatus else { continue }
                let stage = o["stage"]?.stringValueForStatus ?? ModelRouting.stage(for: task)
                let tin = o["tokens_in"]?.intValueForStatus ?? 0
                let tout = o["tokens_out"]?.intValueForStatus ?? 0
                let cost = o["cost_usd"]?.doubleValueForStatus ?? 0
                var v = legacy[stage] ?? (Set<String>(), 0, 0, 0)
                v.models.insert(model); v.tin += tin; v.tout += tout; v.cost += cost
                legacy[stage] = v
            }
            if !legacy.isEmpty {
                print("\nAI usage (llm/usage.json; run the stage again to store it in the manifest)")
                print("stage  model                     tokens in/out   cost")
                var total = 0.0
                for stage in graph.ordered.map(\.id).filter({ legacy[$0] != nil }) {
                    let v = legacy[stage]!
                    print("\(stage)\t\(v.models.sorted().joined(separator: ","))\t\(v.tin)/\(v.tout)\t\t" + String(format: "$%.4f", v.cost))
                    total += v.cost
                }
                print(String(format: "total  $%.4f", total))
            }
        }
    }
}

struct Run: AsyncParsableCommand {
    static let configuration = CommandConfiguration(abstract: "Run the stage graph for a project.")
    @Argument var project: String
    @Option(help: "First stage (e.g. S8).") var from: String?
    @Option(help: "Last stage (e.g. S13).") var to: String?
    @Option(help: "Only this stage.") var only: String?
    @Option(parsing: .upToNextOption, help: "Force these stages to re-run.") var force: [String] = []
    @Flag(help: "Skip S0 doctor.") var noDoctor = false

    func run() async throws {
        let root = projectURL(project)
        let paths = try Paths.detect()
        let selection = StageSelection(from: from, to: to, only: only, force: Set(force), noDoctor: noDoctor)
        let runner = Runner(projectRoot: root, paths: paths, stages: makeStages(), selection: selection)
        do {
            let summary = try await runner.run()
            print("\n=== summary ===")
            for row in summary.rows {
                print("\(row.id)  \(row.result)  \(String(format: "%.1f", row.durationS))s  \(row.title)")
            }
            print(String(format: "total: %.1fs", summary.totalSeconds))
        } catch let error as RunError {
            print("error: \(error)")
            if case .notApproved = error { Foundation.exit(3) }
            Foundation.exit(1)
        } catch {
            print("error: \(error)")
            Foundation.exit(1)
        }
    }
}

enum ApprovalTarget: String, ExpressibleByArgument, CaseIterable {
    case look, script
}

struct Approve: AsyncParsableCommand {
    static let configuration = CommandConfiguration(abstract: "Approve the look or the script.")
    @Argument var project: String
    @Argument var target: ApprovalTarget

    func run() async throws {
        let root = projectURL(project)
        let paths = try Paths.detect()
        let hasher = try StageHasher(projectRoot: root, paths: paths)
        let id = target == .look ? "S8" : "S2"
        let hash = try hasher.hash(id)
        let relative = target == .look ? "08_look/APPROVED" : "02_script/APPROVED"
        let url = root.appendingPathComponent(relative)
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try (hash + "\n").write(to: url, atomically: true, encoding: .utf8)
        print("approved \(target.rawValue) \(hash.prefix(12)) -> \(relative)")
    }
}

struct Stills: AsyncParsableCommand {
    static let configuration = CommandConfiguration(abstract: "Render review stills into 08_look/stills.")
    @Argument var project: String
    @Option(help: "Comma-separated frame numbers.") var frames: String
    @Option(help: "Scale preset or fraction (default 0.5).") var scale: String = "0.5"

    func run() async throws {
        let root = projectURL(project)
        let paths = try Paths.detect()
        let p = try Project.load(root)
        let dir = root.appendingPathComponent("08_look/stills")
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let prefix = dir.appendingPathComponent("f").path
        let sidecar = Sidecar(root: paths.repoRoot)
        let result = try await sidecar.run("cd engine && COMP=\(p.composition) node scripts/stills.mjs \"\(prefix)\" \(frames) \(scale) 90") { print($0) }
        if result.exitCode != 0 { Foundation.exit(1) }
    }
}

struct Clean: AsyncParsableCommand {
    static let configuration = CommandConfiguration(abstract: "Remove generated outputs or engine temp files.")
    @Argument var project: String?
    @Flag(help: "Also remove look rounds.") var intermediates = false
    @Flag(help: "Remove everything generated, including manifest and approvals.") var all = false
    @Flag(help: "Remove engine/.remotion-tmp.") var engineTmp = false

    func run() async throws {
        let paths = try Paths.detect()
        if engineTmp {
            let tmp = paths.engine.appendingPathComponent(".remotion-tmp")
            try? FileManager.default.removeItem(at: tmp)
            print("removed \(tmp.path)")
            if project == nil { return }
        }
        guard let project else {
            print("usage: fablion clean <project> [--intermediates] [--all] | fablion clean --engine-tmp")
            Foundation.exit(2)
        }
        let root = projectURL(project)
        let fm = FileManager.default
        let generated = ["09_render", "10_score", "11_sfx", "12_mix", "13_qa", "logs", "final.mp4"]
        for relative in generated {
            let url = root.appendingPathComponent(relative)
            if fm.fileExists(atPath: url.path) {
                try? fm.removeItem(at: url)
                print("removed \(relative)")
            }
        }
        if intermediates || all {
            let look = root.appendingPathComponent("08_look")
            if let entries = try? fm.contentsOfDirectory(at: look, includingPropertiesForKeys: nil) {
                for entry in entries where entry.lastPathComponent.hasPrefix("round_") {
                    try? fm.removeItem(at: entry)
                    print("removed 08_look/\(entry.lastPathComponent)")
                }
            }
        }
        if all {
            for relative in ["manifest.json", "08_look/APPROVED", "02_script/APPROVED"] {
                let url = root.appendingPathComponent(relative)
                if fm.fileExists(atPath: url.path) {
                    try? fm.removeItem(at: url)
                    print("removed \(relative)")
                }
            }
        }
    }
}
