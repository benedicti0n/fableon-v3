import Testing
import Foundation
@testable import FablionCore

private func tempRepo() throws -> URL {
    let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    let fm = FileManager.default
    try fm.createDirectory(at: root.appendingPathComponent("projects/base/01_research"), withIntermediateDirectories: true)
    try fm.createDirectory(at: root.appendingPathComponent("projects/base/02_script"), withIntermediateDirectories: true)
    try fm.createDirectory(at: root.appendingPathComponent("projects/base/03_voice"), withIntermediateDirectories: true)
    try fm.createDirectory(at: root.appendingPathComponent("projects/base/04_timing"), withIntermediateDirectories: true)
    try fm.createDirectory(at: root.appendingPathComponent("config/profiles"), withIntermediateDirectories: true)
    let meta: [String: Any] = ["version": 1, "id": "base", "title": "Base"]
    try JSONSerialization.data(withJSONObject: meta).write(to: root.appendingPathComponent("projects/base/project.json"))
    try "an idea".write(to: root.appendingPathComponent("projects/base/idea.txt"), atomically: true, encoding: .utf8)
    for rel in ["01_research/topics.json", "01_research/topic.json", "01_research/facts.json",
                "02_script/script.json", "02_script/APPROVED",
                "03_voice/lines.json", "03_voice/lines.txt", "03_voice/tts_params.json",
                "04_timing/words.json", "04_timing/clock.json"] {
        try "{}".write(to: root.appendingPathComponent("projects/base/\(rel)"), atomically: true, encoding: .utf8)
    }
    try Data("wav".utf8).write(to: root.appendingPathComponent("projects/base/03_voice/voice.wav"))
    try "{\"version\":1,\"name\":\"gemini-all\",\"routes\":{}}"
        .write(to: root.appendingPathComponent("config/profiles/gemini-all.json"), atomically: true, encoding: .utf8)
    return root
}

@Test func variantFromS2CopiesResearchOnly() throws {
    let root = try tempRepo()
    let v = try VariantTool.create(repoRoot: root, project: "base", profile: "gemini-all", from: "S2")
    #expect(v.directory.lastPathComponent == "base@gemini-all")
    let fm = FileManager.default
    #expect(fm.fileExists(atPath: v.directory.appendingPathComponent("01_research/facts.json").path))
    #expect(!fm.fileExists(atPath: v.directory.appendingPathComponent("02_script/script.json").path))
    let meta = try JSONSerialization.jsonObject(with: Data(contentsOf: v.directory.appendingPathComponent("project.json"))) as? [String: Any]
    #expect(meta?["ai_profile"] as? String == "gemini-all")
    #expect(meta?["id"] as? String == "base")
}

@Test func variantFromS5CopiesApprovedInputs() throws {
    let root = try tempRepo()
    let v = try VariantTool.create(repoRoot: root, project: "base", profile: "gemini-all", from: "S5")
    let fm = FileManager.default
    for rel in ["02_script/script.json", "03_voice/voice.wav", "04_timing/clock.json"] {
        #expect(fm.fileExists(atPath: v.directory.appendingPathComponent(rel).path), "\(rel)")
    }
}

@Test func variantRejectsBadStartsAndDuplicates() throws {
    let root = try tempRepo()
    #expect(throws: VariantError.self) {
        try VariantTool.create(repoRoot: root, project: "base", profile: "gemini-all", from: "S3")
    }
    _ = try VariantTool.create(repoRoot: root, project: "base", profile: "gemini-all", from: "S2")
    #expect(throws: VariantError.self) {
        try VariantTool.create(repoRoot: root, project: "base", profile: "gemini-all", from: "S2")
    }
}

private func usage(model: String, tin: Int, tout: Int, cost: Double) -> LLMUsage {
    LLMUsage(task: "script", provider: "google", model: model, profile: "gemini-all", promptTemplateHash: "h",
             tokensIn: tin, tokensOut: tout, cachedTokens: 0, costUSD: cost, repairs: 1, retries: 2,
             latencyS: 1, cached: false)
}

@Test func compareAggregatesCostAndRatings() throws {
    let root = try tempRepo()
    _ = try VariantTool.create(repoRoot: root, project: "base", profile: "gemini-all", from: "S2")
    let fm = FileManager.default
    let baseLLM = root.appendingPathComponent("projects/base/llm")
    let varLLM = root.appendingPathComponent("projects/base@gemini-all/llm")
    try fm.createDirectory(at: baseLLM, withIntermediateDirectories: true)
    try fm.createDirectory(at: varLLM, withIntermediateDirectories: true)
    try JSONEncoder().encode([usage(model: "deepseek-v4-pro", tin: 1000, tout: 500, cost: 0.01)])
        .write(to: baseLLM.appendingPathComponent("usage.json"))
    try JSONEncoder().encode([usage(model: "gemini-3.1-pro-preview", tin: 2000, tout: 100, cost: 0.02)])
        .write(to: varLLM.appendingPathComponent("usage.json"))
    try fm.createDirectory(at: root.appendingPathComponent("reports/compare"), withIntermediateDirectories: true)
    let ratings: [String: Any] = ["preferred": "base@gemini-all",
                                  "ratings": ["base": ["overall": 2], "base@gemini-all": ["overall": 4]],
                                  "note": "variant wins"]
    try JSONSerialization.data(withJSONObject: ratings)
        .write(to: root.appendingPathComponent("reports/compare/base.ratings.json"))

    let result = try VariantTool.compare(repoRoot: root, project: "base")
    #expect(result.rows.count == 2)
    #expect(result.preferred == "base@gemini-all")
    #expect(result.rows[0].tokensIn == 1000)
    #expect(result.rows[0].costPerRatingPoint == 0.005)
    #expect(result.rows[1].ratingOverall == 4)
    #expect(result.markdown.contains("Preferred by the user: **base@gemini-all**"))
    #expect(result.markdown.contains("$0.0050"))
    #expect(fm.fileExists(atPath: root.appendingPathComponent("reports/compare/base.md").path))
}
