import Foundation
import ArgumentParser
import FablionCore

struct AICritic: AsyncParsableCommand {
    static let configuration = CommandConfiguration(commandName: "critic", abstract: "Render mid-shot stills, score them against the story cards, and apply camera fixes.")
    @Argument var project: String
    @Option var rounds: Int = 2

    func run() async throws {
        let root = projectURL(project)
        let paths = try Paths.detect()
        let projection = try Project.load(root)
        let sidecar = Sidecar(root: paths.repoRoot)
        let cards = try String(contentsOf: root.appendingPathComponent("05_shots/plan.json"), encoding: .utf8)
        let gw = try LLMGateway(paths: paths, projectRoot: root)
        let dir = root.appendingPathComponent("08_look/critic")
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)

        for round in 1...max(1, rounds) {
            let shotsText = try String(contentsOf: root.appendingPathComponent("05_shots/shots.json"), encoding: .utf8)
            let shotsObj = try JSONSerialization.jsonObject(with: Data(shotsText.utf8)) as? [String: Any] ?? [:]
            let shotList = (shotsObj["shots"] as? [[String: Any]]) ?? []
            let frames = shotList.compactMap { s -> Int? in
                guard let a = s["a"] as? Int, let b = s["b"] as? Int else { return nil }
                return (a + b) / 2
            }
            guard !frames.isEmpty else { throw ValidationError("no shots") }
            let frameArg = frames.map(String.init).joined(separator: ",")
            let prefix = dir.appendingPathComponent("r\(round)_f").path
            let film = root.appendingPathComponent("07_cast/film.json").path
            try await sidecar.run("cd engine && COMP=\(projection.composition) FILM=\"\(film)\" node scripts/stills.mjs \"\(prefix)\" \(frameArg) 0.5 90", timeout: 1800) { print($0) }
            let sheet = dir.appendingPathComponent("r\(round)_sheet.jpg").path
            try await sidecar.run("\"\(paths.repoRoot.path)/.venv/bin/python\" engine/scripts/sheet.py \"\(prefix)\" \"\(sheet)\" \(frameArg)", timeout: 300) { print($0) }
            let data = try Data(contentsOf: URL(fileURLWithPath: sheet))

            var prompt = try String(contentsOf: paths.repoRoot.appendingPathComponent("prompts/shot_critic.md"), encoding: .utf8)
            prompt = prompt.replacingOccurrences(of: "{{cards}}", with: cards)
            prompt = prompt.replacingOccurrences(of: "{{shots}}", with: shotsText)
            let result = try await gw.completeJSON(task: "look_review", messages: [LLMMessage(role: "user", text: prompt, imagePNG: data)],
                                                   schema: "schemas/shot_critic.schema.json", templateHash: LLMGateway.hash(prompt), maxRepairs: 2)
            try Data(result.text.utf8).write(to: dir.appendingPathComponent("r\(round).json"))
            let critic = try JSONDecoder().decode(ShotCriticDoc.self, from: Data(result.text.utf8))
            print("critic round \(round): mean \(critic.mean)")
            if critic.mean >= 4, critic.items.allSatisfy({ $0.score >= 3 }) { print("critic: pass"); return }
            try apply(critic, to: root)
            try await sidecar.run("node engine/scripts/assemble_film.mjs \"\(root.path)\"", timeout: 300) { print($0) }
        }
        print("critic: rounds exhausted; shots updated for the next look")
    }

    private func apply(_ critic: ShotCriticDoc, to root: URL) throws {
        let url = root.appendingPathComponent("05_shots/shots.json")
        var doc = (try JSONSerialization.jsonObject(with: Data(contentsOf: url))) as? [String: Any] ?? [:]
        var shots = (doc["shots"] as? [[String: Any]]) ?? []
        for item in critic.items {
            guard let i = shots.firstIndex(where: { ($0["id"] as? Int) == item.shot }) else { continue }
            var shot = shots[i]
            var cams = (shot["cams"] as? [[String: Any]]) ?? []
            guard !cams.isEmpty else { continue }
            var cam = cams[0]
            let dist = (cam["dist"] as? Double) ?? Double(cam["dist"] as? Int ?? 40)
            cam["dist"] = max(1.5, min(260, dist * item.fix.distMult))
            let az = (cam["az_deg"] as? Double) ?? Double(cam["az_deg"] as? Int ?? 0)
            cam["az_deg"] = max(-180, min(180, az + item.fix.azDelta))
            let el = (cam["el_deg"] as? Double) ?? Double(cam["el_deg"] as? Int ?? 0)
            cam["el_deg"] = max(-10, min(60, el + item.fix.elDelta))
            cams[0] = cam; shot["cams"] = cams; shots[i] = shot
        }
        doc["shots"] = shots
        try JSONSerialization.data(withJSONObject: doc, options: [.prettyPrinted, .sortedKeys]).write(to: url)
        print("critic: applied camera fixes to \(critic.items.count) shot(s)")
    }
}

struct ShotCriticDoc: Codable { var mean: Double; var items: [ShotCriticItem] }
struct ShotCriticItem: Codable {
    var shot: Int; var score: Int; var issues: [String]; var fix: ShotFix
}
struct ShotFix: Codable {
    var distMult: Double; var azDelta: Double; var elDelta: Double
    enum CodingKeys: String, CodingKey { case distMult = "dist_mult"; case azDelta = "az_delta"; case elDelta = "el_delta" }
}
