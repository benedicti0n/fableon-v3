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
            do {
                var sd = try readJSON(root.appendingPathComponent("05_shots/shots.json"))
                var list = (sd["shots"] as? [[String: Any]]) ?? []
                if shotID <= list.count {
                    let cast = try readJSON(root.appendingPathComponent("07_cast/cast.json"))
                    list[shotID - 1] = template(card, shot: list[shotID - 1], cast: cast)
                    sd["shots"] = list
                    try writeJSON(sd, root.appendingPathComponent("05_shots/shots.json"))
                    _ = try? await sidecar.run("node engine/scripts/assemble_film.mjs \"\(root.path)\"", timeout: 120) { _ in }
                }
            }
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
                let eyesPrompt = "Shot \(shotID). Story card:\n\(jsonText(card))\n\nJudge the strip against this card and the Pisa reference. Return ONLY the score JSON."
                let eyes: ShotEyesScore
                var eyesFailed = false
                do {
                    let result = try await gw.completeJSON(task: "look_review", messages: [
                        LLMMessage(role: "user", text: eyesPrompt, imagePNG: try Data(contentsOf: URL(fileURLWithPath: strip))),
                        LLMMessage(role: "user", text: "Pisa golden reference.", imagePNG: pisa),
                    ], schema: "schemas/shot_eyes_scores.schema.json", templateHash: LLMGateway.hash(eyesPrompt), maxRepairs: 2)
                    try Data(result.text.utf8).write(to: rd.appendingPathComponent("critique.json"))
                    eyes = try JSONDecoder().decode(ShotEyesScore.self, from: Data(result.text.utf8))
                } catch {
                    try Data("\(error)".utf8).write(to: rd.appendingPathComponent("critique.error.txt"))
                    eyesFailed = true
                    eyes = ShotEyesScore(shot: shotID, story: 3, characters: 3, setting: 3, framing: 3, light: 3,
                                         pisaQuality: false, reasons: ["eyes failed: \(error)"])
                }
                let scoresOK = min(eyes.story, eyes.characters, eyes.setting, eyes.framing, eyes.light) >= 4
                passed = !eyesFailed && imageIssues.isEmpty && picIssues.isEmpty && scoresOK && eyes.pisaQuality
                lastFailures = imageIssues + picIssues.map { "\($0["check"] ?? "?") \($0["hint"] ?? "")" } + (eyesFailed ? ["eyes-error"] : (passed ? [] : ["critic \(eyes.story)/\(eyes.characters)/\(eyes.setting)/\(eyes.framing)/\(eyes.light) pisa=\(eyes.pisaQuality)"]))
                print("shot \(shotID) round \(round): \(passed ? "PASS" : "fail")")
                if passed { break }
                var edit: CameraEdit? = nil
                if eyesFailed { continue }
                if let fixTemplate = try? String(contentsOf: paths.repoRoot.appendingPathComponent("prompts/shot_fix.md"), encoding: .utf8) {
                    let fixPrompt = fixTemplate
                        .replacingOccurrences(of: "{{shot}}", with: jsonText(shot))
                        .replacingOccurrences(of: "{{card}}", with: jsonText(card))
                        .replacingOccurrences(of: "{{failures}}", with: (imageIssues + picIssues.map { "\($0["check"] ?? "?"): \($0["hint"] ?? "")" }).joined(separator: "\n"))
                        .replacingOccurrences(of: "{{scores}}", with: jsonText(["story": eyes.story, "characters": eyes.characters, "setting": eyes.setting, "framing": eyes.framing, "light": eyes.light, "pisa": eyes.pisaQuality]))
                    if let r = try? await gw.completeJSON(task: "director_shots", messages: [LLMMessage(role: "user", text: fixPrompt)],
                                                          schema: "schemas/shot_camera_edit.schema.json", templateHash: LLMGateway.hash(fixPrompt), maxRepairs: 2) {
                        try? Data(r.text.utf8).write(to: rd.appendingPathComponent("fix.json"))
                        edit = try? JSONDecoder().decode(CameraEdit.self, from: Data(r.text.utf8))
                    }
                }
                shotList[shotID - 1] = apply(edit, to: shot)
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

    private func template(_ card: [String: Any], shot: [String: Any], cast: [String: Any]) -> [String: Any] {
        var s = shot
        let subject = card["subject"] as? String ?? "campanile"
        let size = card["size"] as? String ?? "wide"
        let action = (card["action"] as? String ?? "").lowercased()
        var target: [Double] = [0, 2, 8], h = 1.75
        if subject == "cat" { h = 0.6 } else if subject == "pigeon" { h = 0.3 }
        if subject == "campanile" || subject.hasPrefix("campanile.") {
            if action.contains("crack") || action.contains("peel") || action.contains("detach") { target = [0, 32, -6] }
            else { target = [0, 38, 0] }
            h = 70
        } else {
            let castShots = (cast["shots"] as? [String: Any]) ?? [:]
            let key = String(shot["id"] as? Int ?? 1)
            let all = ([castShots[key]] + castShots.values).compactMap { $0 as? [String: Any] }
            for cs in all {
                if let actors = cs["actors"] as? [[String: Any]],
                   let a = actors.first(where: { ($0["outfit"] as? String) == subject }),
                   let at = a["at"] as? [Double], at.count == 3 {
                    target = [at[0], at[1] + h * 0.55, at[2]]; break
                }
            }
        }
        let dist: Double = ["close", "insert"].contains(size) ? 3.5 : size == "medium" ? 10 : size == "wide" ? 18 : size == "aerial" ? 50 : 30
        let frac: Double = ["close", "insert"].contains(size) ? 0.60 : size == "medium" ? 0.32 : size == "wide" ? 0.15 : size == "aerial" ? 0.06 : 0.10
        let actorDist = max(2, h / (0.828 * frac))
        let d = subject == "campanile" || subject.hasPrefix("campanile.") ? (action.contains("crack") ? 30 : size == "aerial" ? 180 : size == "close" ? 60 : 120) : actorDist
        let az = subject == "campanile" || subject.hasPrefix("campanile.") ? 25 + Double((shot["id"] as? Int ?? 1) * 25) : atan2(target[2], target[0]) * 180 / Double.pi
        let f = shot["a"] as? Int ?? 0, mid = f + ((shot["b"] as? Int ?? f + 60) - f) / 2
        s["cams"] = [
            ["f": f, "kind": "frame", "target": target, "dist": d, "az_deg": az, "el_deg": 8, "fov": 45, "push": ["from": f, "rate": 0.003]],
            ["f": mid, "kind": "frame", "target": target, "dist": d * 1.08, "az_deg": az + 8, "el_deg": 9, "fov": 45, "dur": max(8, (shot["b"] as? Int ?? f + 60) - mid)],
        ]
        return s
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
    private func apply(_ e: CameraEdit?, to shot: [String: Any]) -> [String: Any] {
        var s = shot
        var cams = (s["cams"] as? [[String: Any]]) ?? []
        if !cams.isEmpty {
            var c = cams[0]
            let d = (c["dist"] as? Double) ?? Double(c["dist"] as? Int ?? 40)
            c["dist"] = max(2, min(260, d * (e?.distMult ?? 1.1)))
            let az = (c["az_deg"] as? Double) ?? Double(c["az_deg"] as? Int ?? 0)
            c["az_deg"] = max(-180, min(180, az + (e?.azDelta ?? 0)))
            let el = (c["el_deg"] as? Double) ?? Double(c["el_deg"] as? Int ?? 0)
            c["el_deg"] = max(-10, min(60, el + (e?.elDelta ?? 0)))
            cams[0] = c; s["cams"] = cams
        }
        return s
    }
}

struct ShotEyesScore: Codable {
    var shot: Int; var story: Int; var characters: Int; var setting: Int; var framing: Int; var light: Int
    var pisaQuality: Bool; var reasons: [String]
    enum CodingKeys: String, CodingKey { case shot, story, characters, setting, framing, light, reasons; case pisaQuality = "pisa_quality" }
}
struct CameraEdit: Codable {
    var shot: Int; var distMult: Double; var azDelta: Double; var elDelta: Double; var reason: String
    enum CodingKeys: String, CodingKey { case shot, reason; case distMult = "dist_mult"; case azDelta = "az_delta"; case elDelta = "el_delta" }
}
