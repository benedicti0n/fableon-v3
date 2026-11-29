import Foundation
import ArgumentParser
import FablionCore

struct AICalibrate: AsyncParsableCommand {
    static let configuration = CommandConfiguration(commandName: "calibrate", abstract: "Run the critic calibration set for a profile.")
    @Option var profile: String = "deepseek-flash-1017"

    func run() async throws {
        let paths = try Paths.detect()
        let root = paths.repoRoot.appendingPathComponent("tests/critic")
        let manifest = (try JSONSerialization.jsonObject(with: Data(contentsOf: root.appendingPathComponent("manifest.json")))) as? [String: Any] ?? [:]
        let items = (manifest["items"] as? [[String: Any]]) ?? []
        let gw = try LLMGateway(paths: paths, projectRoot: paths.repoRoot.appendingPathComponent("projects/engineering-failure"), profile: profile)
        var rows: [[String: Any]] = []
        var good = 0, bad = 0, pisaOK = 0
        for (i, item) in items.enumerated() {
            let file = item["file"] as? String ?? ""
            let label = item["label"] as? String ?? ""
            let pisa = item["pisa"] as? Bool ?? false
            let data = try Data(contentsOf: root.appendingPathComponent(file))
            let prompt = "Score this frame 1-5 on story, characters, setting, framing, light. The Pisa golden frames are the 4-5 reference: a frame that matches them gets 4 or 5; a failed frame (wall, empty, cut head, polyhedra) gets 1-2. pisa_quality is true only if it would sit in the Pisa film. Return ONLY the score JSON."
            let r = try await gw.completeJSON(task: "look_review", messages: [LLMMessage(role: "user", text: prompt, imagePNG: data)],
                                               schema: "schemas/shot_eyes_scores.schema.json", templateHash: LLMGateway.hash(prompt), maxRepairs: 2)
            let obj = (try? JSONSerialization.jsonObject(with: Data(r.text.utf8))) as? [String: Any] ?? [:]
            let scores = ["story", "characters", "setting", "framing", "light"].compactMap { obj[$0] as? Int }
            let minScore = scores.min() ?? 1
            let pisaOut = obj["pisa_quality"] as? Bool ?? false
            let ok = label == "good" ? minScore >= 4 : minScore <= 2
            if ok { if label == "good" { good += 1 } else { bad += 1 } }
            if pisaOut == pisa { pisaOK += 1 }
            rows.append(["file": file, "label": label, "scores": scores, "pisa": pisaOut, "correct": ok,
                         "image_bytes": data.count, "model": r.usage.model, "latency_s": r.usage.latencyS,
                         "cost_usd": r.usage.costUSD, "raw": r.text])
        }
        let total = rows.count
        let summary: [String: Any] = ["profile": profile, "good_correct": good, "bad_correct": bad, "total": total,
                                      "pisa_correct": pisaOK, "items": rows]
        try FileManager.default.createDirectory(at: paths.repoRoot.appendingPathComponent("reports/phase6c"), withIntermediateDirectories: true)
        try JSONSerialization.data(withJSONObject: summary, options: [.prettyPrinted, .sortedKeys])
            .write(to: paths.repoRoot.appendingPathComponent("reports/phase6c/calibration-\(profile).json"))
        print("calibration \(profile): good \(good)/6 bad \(bad)/6 pisa \(pisaOK)/\(total)")
    }
}
