import Foundation

/// Variant creation and comparison, kept free of CLI state so both can be
/// exercised with a temporary repo in tests.
public enum VariantTool {
    public static let startStages = ["S1", "S2", "S5"]

    public struct Variant: Sendable {
        public var directory: URL
        public var id: String
        public var profile: String
        public var from: String
    }

    public static func create(repoRoot: URL, project: String, profile: String, from: String) throws -> Variant {
        let projects = repoRoot.appendingPathComponent("projects")
        let src = project.hasPrefix("/") ? URL(fileURLWithPath: project).standardizedFileURL
            : projects.appendingPathComponent(project).standardizedFileURL
        guard startStages.contains(from) else {
            throw VariantError.message("--from must be one of \(startStages.joined(separator: ", "))")
        }
        let profileURL = repoRoot.appendingPathComponent("config/profiles/\(profile).json")
        guard FileManager.default.fileExists(atPath: profileURL.path) else {
            throw VariantError.message("profile \(profile) not found")
        }
        guard let metaData = try? Data(contentsOf: src.appendingPathComponent("project.json")),
              let meta = try? JSONSerialization.jsonObject(with: metaData) as? [String: Any] else {
            throw VariantError.message("project.json missing in \(src.path)")
        }
        let id = meta["id"] as? String ?? src.lastPathComponent
        let dest = projects.appendingPathComponent("\(id)@\(profile)")
        let fm = FileManager.default
        if fm.fileExists(atPath: dest.path) { throw VariantError.message("variant exists: \(dest.path)") }

        func source(_ rel: String) -> URL { src.appendingPathComponent(rel) }
        var required: [String] = ["project.json", "idea.txt"]
        if from == "S2" || from == "S5" {
            required += ["01_research/topics.json", "01_research/topic.json", "01_research/facts.json"]
        }
        if from == "S5" {
            required += ["02_script/script.json", "02_script/APPROVED",
                         "03_voice/voice.wav", "03_voice/lines.json", "03_voice/lines.txt", "03_voice/tts_params.json",
                         "04_timing/words.json", "04_timing/clock.json"]
        }
        for rel in required where !fm.fileExists(atPath: source(rel).path) {
            throw VariantError.message("cannot start at \(from): \(rel) is missing")
        }

        try fm.createDirectory(at: dest, withIntermediateDirectories: true)
        for rel in required where rel != "project.json" {
            let a = source(rel), b = dest.appendingPathComponent(rel)
            try fm.createDirectory(at: b.deletingLastPathComponent(), withIntermediateDirectories: true)
            try fm.copyItem(at: a, to: b)
        }
        var m = meta
        m["ai_profile"] = profile
        let data = try JSONSerialization.data(withJSONObject: m, options: [.prettyPrinted, .sortedKeys])
        try data.write(to: dest.appendingPathComponent("project.json"), options: .atomic)
        return Variant(directory: dest, id: id, profile: profile, from: from)
    }

    public struct Row: Sendable {
        public var name: String
        public var models: String
        public var tokensIn: Int
        public var tokensOut: Int
        public var cost: Double
        public var repairs: Int
        public var retries: Int
        public var final: Bool
        public var ratingOverall: Int?
        public var costPerRatingPoint: Double?

        public var jsonObject: [String: Any] {
            var o: [String: Any] = ["name": name, "models": models, "tokens_in": tokensIn, "tokens_out": tokensOut,
                                    "cost": cost, "repairs": repairs, "retries": retries, "final": final]
            if let ratingOverall { o["rating_overall"] = ratingOverall }
            if let costPerRatingPoint { o["cost_per_rating_point"] = costPerRatingPoint }
            return o
        }
    }

    public struct Comparison: Sendable {
        public var id: String
        public var preferred: String?
        public var note: String?
        public var rows: [Row]
        public var markdown: String
    }

    public static func compare(repoRoot: URL, project: String) throws -> Comparison {
        let projects = repoRoot.appendingPathComponent("projects")
        let base = project.hasPrefix("/") ? URL(fileURLWithPath: project).standardizedFileURL.lastPathComponent
            : URL(fileURLWithPath: project).lastPathComponent
        let id = base.split(separator: "@").first.map(String.init) ?? base
        let all = (try? FileManager.default.contentsOfDirectory(at: projects, includingPropertiesForKeys: nil)) ?? []
        let dirs = all.filter { $0.lastPathComponent == id || $0.lastPathComponent.hasPrefix(id + "@") }
            .sorted { $0.lastPathComponent < $1.lastPathComponent }
        guard !dirs.isEmpty else { throw VariantError.message("no project named \(id)") }

        var rows: [Row] = []
        for dir in dirs {
            let usage: [LLMUsage]
            if let data = try? Data(contentsOf: dir.appendingPathComponent("llm/usage.json")) {
                usage = (try? JSONDecoder().decode([LLMUsage].self, from: data)) ?? []
            } else {
                usage = []
            }
            var tin = 0, tout = 0, cost = 0.0, repairs = 0, retries = 0
            var models = Set<String>()
            for u in usage {
                tin += u.tokensIn; tout += u.tokensOut; cost += u.costUSD
                repairs += u.repairs; retries += u.retries
                models.insert(u.model)
            }
            let final = FileManager.default.fileExists(atPath: dir.appendingPathComponent("final.mp4").path)
            rows.append(Row(name: dir.lastPathComponent, models: models.sorted().joined(separator: ","),
                            tokensIn: tin, tokensOut: tout, cost: cost, repairs: repairs,
                            retries: retries, final: final))
        }

        let outDir = repoRoot.appendingPathComponent("reports/compare")
        try FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)
        var preferred: String?
        var ratings: [String: Int] = [:]
        var note: String?
        if let data = try? Data(contentsOf: outDir.appendingPathComponent("\(id).ratings.json")),
           let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
            preferred = obj["preferred"] as? String
            note = obj["note"] as? String
            if let raw = obj["ratings"] as? [String: Any] {
                for (name, v) in raw where ratings[name] == nil {
                    if let r = v as? [String: Any], let overall = r["overall"] as? Int { ratings[name] = overall }
                }
            }
        }
        for i in rows.indices {
            if let overall = ratings[rows[i].name], overall > 0 {
                rows[i].ratingOverall = overall
                rows[i].costPerRatingPoint = rows[i].cost / Double(overall)
            }
        }

        var md = "# Model comparison: \(id)\n\n"
        if let preferred { md += "Preferred by the user: **\(preferred)**.\n\n" }
        if let note { md += "> \(note)\n\n" }
        md += "| variant | models | tokens in/out | cost | repairs | retries | final |\n|---|---|---:|---:|---:|---:|:---:|\n"
        for r in rows {
            let label = r.name == preferred ? "**\(r.name)**" : r.name
            let cost = String(format: "$%.4f", r.cost)
            let final = r.final ? "yes" : "no"
            md += "| \(label) | \(r.models) | \(r.tokensIn)/\(r.tokensOut) | \(cost) | \(r.repairs) | \(r.retries) | \(final) |\n"
        }
        md += "\n## Human ratings (1–5)\n\n| variant | facts | script/Hindi | humour | visuals | timing | overall | cost per rating point |\n|---|---:|---:|---:|---:|---:|---:|---:|\n"
        for r in rows {
            let overall = r.ratingOverall.map(String.init) ?? ""
            let cpr = r.costPerRatingPoint.map { String(format: "$%.4f", $0) } ?? ""
            md += "| \(r.name) |  |  |  |  |  | \(overall) | \(cpr) |\n"
        }

        try md.write(to: outDir.appendingPathComponent("\(id).md"), atomically: true, encoding: .utf8)
        let json = try JSONSerialization.data(withJSONObject: rows.map(\.jsonObject), options: [.prettyPrinted, .sortedKeys])
        try json.write(to: outDir.appendingPathComponent("\(id).json"))
        return Comparison(id: id, preferred: preferred, note: note, rows: rows, markdown: md)
    }
}

public enum VariantError: Error, CustomStringConvertible {
    case message(String)
    public var description: String {
        switch self { case .message(let m): return m }
    }
}
