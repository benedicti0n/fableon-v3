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
        subcommands: [Doctor.self, Keys.self, Profile.self, NewProject.self, Pick.self, AI.self, Status.self, Run.self, Approve.self, Stills.self, Clean.self]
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
            "review_frames": [30, 120, 240, 360, 480, 600, 720, 840],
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
    static let configuration = CommandConfiguration(abstract: "Run an LLM task against a project.", subcommands: [AITopics.self])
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

struct Status: AsyncParsableCommand {
    static let configuration = CommandConfiguration(abstract: "Show stage status for a project.")
    @Argument var project: String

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
