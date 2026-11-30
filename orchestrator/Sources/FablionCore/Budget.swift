import Foundation

/// Length budgets derived from the project target and the calibrated voice table.
public struct ScriptBudget: Sendable {
    public var targetSeconds: Double
    public var linesMin: Int
    public var linesMax: Int
    public var charsMin: Int
    public var charsMax: Int
    public var shotsMin: Int
    public var shotsMax: Int
}

public enum Budget {
    public static func script(targetSeconds: Double, pace: Double, voice: [String: Any]) -> ScriptBudget {
        let lead = (voice["lead_s"] as? Double) ?? 0.25
        let tail = (voice["tail_s"] as? Double) ?? 1.304
        let cps = (voice["hindi_chars_per_speech_second"] as? Double) ?? 13.686
        let pauses = (voice["pause_table_s"] as? [Double]) ?? [0.45, 0.30, 0.35, 0.35, 0.30, 0.40]
        let meanPause = pauses.isEmpty ? 0.0 : pauses.reduce(0, +) / Double(pauses.count)
        let lines = max(7, min(24, Int(round((targetSeconds - lead - tail) / 4.3))))
        let speech = max(1, targetSeconds - lead - tail - Double(lines - 1) * meanPause)
        let chars = Int((speech * cps * (pace / 1.12)).rounded())
        let shotsMin = max(7, Int((targetSeconds * 0.42).rounded()))
        let shotsMax = max(shotsMin + 2, Int((targetSeconds * 0.50).rounded()))
        return ScriptBudget(targetSeconds: targetSeconds, linesMin: lines, linesMax: lines,
                            charsMin: Int((Double(chars) * 0.92).rounded()), charsMax: Int((Double(chars) * 1.08).rounded()),
                            shotsMin: shotsMin, shotsMax: shotsMax)
    }

    public static func load(repoRoot: URL, projectRoot: URL) -> ScriptBudget {
        let voice = (try? JSONSerialization.jsonObject(with: Data(contentsOf: repoRoot.appendingPathComponent("config/voice.json")))) as? [String: Any] ?? [:]
        let project = (try? JSONSerialization.jsonObject(with: Data(contentsOf: projectRoot.appendingPathComponent("project.json")))) as? [String: Any] ?? [:]
        let target = (project["target_seconds"] as? Double) ?? Double(project["target_seconds"] as? Int ?? 32)
        let pace = ((project["voice"] as? [String: Any])?["pace"] as? Double) ?? 1.12
        return script(targetSeconds: target, pace: pace, voice: voice)
    }
}
