import Foundation
import ArgumentParser
import FablionCore

struct AIShotLoop: AsyncParsableCommand {
    static let configuration = CommandConfiguration(commandName: "shot-loop", abstract: "Per-shot picture checks + eyes + camera repair, max 3 rounds.")
    @Argument var project: String
    @Option var profile: String = "deepseek-flash-1017"
    @Option var rounds: Int = 3

    func run() async throws {
        let root = projectURL(project)
        let paths = try Paths.detect()
        let proj = try Project.load(root)
        let sidecar = Sidecar(root: paths.repoRoot)
        let gw = try LLMGateway(paths: paths, projectRoot: root, profile: profile)
        let planText = try String(contentsOf: root.appendingPathComponent("05_shots/plan.json"), encoding: .utf8)
        let plan = try JSONSerialization.jsonObject(with: Data(planText.utf8)) as? [String: Any] ?? [:]
        let cards = (plan["cards"] as? [[String: Any]]) ?? []
        let pisa = try Data(contentsOf: paths.repoRoot.appendingPathComponent("reports/phase6c-trial/pisa-reference.png"))
        var summary: [[String: Any]] = []

        for (i, card) in cards.enumerated() {
            let shotID = i + 1
            let dir = root.appendingPathComponent("08_look/shot_\(shotID)")
            try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            var passed = false, used = 0
            var lastFailures: [String] = []
            for round in 1...max(1, rounds) {
                used = round
                let rd = dir.appendingPathComponent("round_\(round)")
                try FileManager.default.createDirectory(at: rd, withIntermediateDirectories: true)
                var shotsDoc = try readJSON(root.appendingPathComponent("05_shots/shots.json"))
                var shotList = (shotsDoc["shots"] as? [[String: Any]]) ?? []
                guard shotID <= shotList.count else { break }
                let shot = shotList[shotID - 1]
                let a = shot["a"] as? Int ?? 0, b = shot["b"] as? Int ?? a + 60
                let frames = "\(a),\((a + b) / 2),\(max(a, b - 1))"
                let prefix = rd.appendingPathComponent("f").path
                try await sidecar.run("cd engine && COMP=\(proj.composition) FILM=\"\(root.appendingPathComponent("07_cast/film.json").path)\" node scripts/stills.mjs \"\(prefix)\" \(frames) 0.5 90", timeout: 900) { _ in }
                let strip = rd.appendingPathComponent("strip.jpg").path
                try await sidecar.run("\"\(paths.repoRoot.path)/.venv/bin/python\" engine/scripts/sheet.py \"\(prefix)\" \"\(strip)\" \(frames)", timeout: 120) { _ in }
                let checksPath = rd.appendingPathComponent("checks.json").path
                _ = try? await sidecar.run("\"\(paths.repoRoot.path)/.venv/bin/python\" engine/scripts/image_checks.py \"\(prefix)\" \(frames) --json \"\(checksPath)\"", timeout: 120) { _ in }
                let checks = (try? readJSON(URL(fileURLWithPath: checksPath))) ?? [:]
                let imageIssues = (checks["items"] as? [[String: Any]])?.flatMap { ($0["issues"] as? [String]) ?? [] } ?? []

                let picPath = rd.appendingPathComponent("picture.json").path
                _ = try? await sidecar.run("npx tsx engine/scripts/picture_check.mts \"\(root.appendingPathComponent("05_shots/plan.json").path)\" \"\(root.appendingPathComponent("07_cast/film.json").path)\" --json \"\(picPath)\"", timeout: 120) { _ in }
                let pic = (try? readJSON(URL(fileURLWithPath: picPath))) ?? [:]
                let picIssues = ((pic["issues"] as? [[String: Any]]) ?? []).filter { ($0["shot"] as? Int) == shotID }
                let picText = picIssues.map { "\($0["check"] ?? "?"): \($0["hint"] ?? "")" }.joined(separator: "\n")

                let prompt = "Shot \(shotID). Story card:\n\(jsonText(card))\n\nCamera:\n\(jsonText(shot["cams"] ?? []))\n\nMachine checks:\n\(imageIssues.joined(separator: "\n"))\n\(picText)\n\nReturn ONLY the JSON."
                let eyes: ShotEyes
                var rawCamera: [[String: Any]]? = nil
                do {
                    let result = try await gw.complete(task: "look_review", messages: [
                        LLMMessage(role: "user", text: prompt, imagePNG: try Data(contentsOf: URL(fileURLWithPath: strip))),
                        LLMMessage(role: "user", text: "Pisa golden reference.", imagePNG: pisa),
                    ], templateHash: LLMGateway.hash(prompt))
                    try Data(result.text.utf8).write(to: rd.appendingPathComponent("critique.raw.txt"))
                    if let obj = try? JSONSerialization.jsonObject(with: Data(result.text.utf8)) as? [String: Any] {
                        rawCamera = obj["camera"] as? [[String: Any]]
                    }
                    eyes = parseEyes(result.text, shotID)
                } catch {
                    try Data("\(error)".utf8).write(to: rd.appendingPathComponent("critique.error.txt"))
                    eyes = ShotEyes(shot: shotID, story: 3, characters: 3, setting: 3, framing: 3, light: 3,
                                    pisaQuality: false, reasons: ["eyes failed: \(error)"],
                                    fix: ShotEyesFix(distMult: 1.2, azDelta: 0, elDelta: 0))
                }
                let scoresOK = min(eyes.story, eyes.characters, eyes.setting, eyes.framing, eyes.light) >= 4
                passed = imageIssues.isEmpty && picIssues.isEmpty && scoresOK && eyes.pisaQuality
                lastFailures = imageIssues + picIssues.map { "\($0["check"] ?? "?") \($0["hint"] ?? "")" } + (passed ? [] : ["critic \(eyes.story)/\(eyes.characters)/\(eyes.setting)/\(eyes.framing)/\(eyes.light) pisa=\(eyes.pisaQuality)"])
                print("shot \(shotID) round \(round): \(passed ? "PASS" : "fail")")
                if passed { break }
                shotList[shotID - 1] = apply(eyes, to: shot, camera: rawCamera)
                shotsDoc["shots"] = shotList
                try writeJSON(shotsDoc, root.appendingPathComponent("05_shots/shots.json"))
                _ = try? await sidecar.run("node engine/scripts/assemble_film.mjs \"\(root.path)\"", timeout: 120) { _ in }
            }
            summary.append(["shot": shotID, "rounds": used, "passed": passed, "failures": lastFailures])
            try JSONSerialization.data(withJSONObject: summary, options: [.prettyPrinted, .sortedKeys]).write(to: root.appendingPathComponent("08_look/shot_loop.json"))
        }
        let passed = summary.filter { $0["passed"] as? Bool == true }.count
        print("shot loop: \(passed)/\(summary.count) passed")
    }

    private func parseEyes(_ text: String, _ shot: Int) -> ShotEyes {
        let obj = (try? JSONSerialization.jsonObject(with: Data(text.utf8))) as? [String: Any] ?? [:]
        let scores = obj["scores"] as? [String: Any] ?? obj
        func num(_ k: String, _ d: Int) -> Int {
            if let v = scores[k] as? Int { return v }
            if let v = scores[k] as? Double { return Int(v) }
            if let v = scores[k] as? String, let i = Int(v) { return i }
            return d
        }
        let fix = obj["fix"] as? [String: Any] ?? [:]
        func fd(_ k: String, _ d: Double) -> Double {
            if let v = fix[k] as? Double { return v }
            if let v = fix[k] as? Int { return Double(v) }
            return d
        }
        let pisa = (obj["pisa_quality"] as? Bool) ?? (obj["pisaQuality"] as? Bool) ?? false
        let reasons = (obj["reasons"] as? [String]) ?? []
        return ShotEyes(shot: shot, story: num("story", 3), characters: num("characters", 3), setting: num("setting", 3),
                        framing: num("framing", 3), light: num("light", 3), pisaQuality: pisa, reasons: reasons,
                        fix: ShotEyesFix(distMult: fd("dist_mult", 1.0), azDelta: fd("az_delta", 0), elDelta: fd("el_delta", 0)))
    }

    private func readJSON(_ url: URL) throws -> [String: Any] {
        (try JSONSerialization.jsonObject(with: Data(contentsOf: url))) as? [String: Any] ?? [:]
    }
    private func jsonText(_ v: Any) -> String {
        (try? JSONSerialization.data(withJSONObject: v, options: [.sortedKeys])).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
    }
    private func writeJSON(_ v: [String: Any], _ url: URL) throws {
        try JSONSerialization.data(withJSONObject: v, options: [.prettyPrinted, .sortedKeys]).write(to: url)
    }
    private func apply(_ e: ShotEyes, to shot: [String: Any], camera: [[String: Any]]? = nil) -> [String: Any] {
        var s = shot
        if let camera, !camera.isEmpty { s["cams"] = camera; return s }
        var cams = (s["cams"] as? [[String: Any]]) ?? []
        if !cams.isEmpty {
            var c = cams[0]
            let d = (c["dist"] as? Double) ?? Double(c["dist"] as? Int ?? 40)
            c["dist"] = max(1.5, min(260, d * e.fix.distMult))
            let az = (c["az_deg"] as? Double) ?? Double(c["az_deg"] as? Int ?? 0)
            c["az_deg"] = max(-180, min(180, az + e.fix.azDelta))
            let el = (c["el_deg"] as? Double) ?? Double(c["el_deg"] as? Int ?? 0)
            c["el_deg"] = max(-10, min(60, el + e.fix.elDelta))
            cams[0] = c; s["cams"] = cams
        }
        return s
    }
}

struct ShotEyes: Codable {
    var shot: Int; var story: Int; var characters: Int; var setting: Int; var framing: Int; var light: Int
    var pisaQuality: Bool; var reasons: [String]; var fix: ShotEyesFix
    enum CodingKeys: String, CodingKey { case shot, story, characters, setting, framing, light, reasons, fix; case pisaQuality = "pisa_quality" }
}
struct ShotEyesFix: Codable { var distMult: Double; var azDelta: Double; var elDelta: Double
    enum CodingKeys: String, CodingKey { case distMult = "dist_mult"; case azDelta = "az_delta"; case elDelta = "el_delta" }
}
