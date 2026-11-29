import Foundation

/// Beat anchors are word ids ("L3W5"); frames are computed, never written by the LLM.
enum BeatResolver {
    static func starts(words: [WordTiming], fps: Int) -> [String: Int] {
        var starts: [String: Int] = [:]
        var counts: [Int: Int] = [:]
        for w in words {
            let n = counts[w.line] ?? 0
            counts[w.line] = n + 1
            let id = w.id ?? "L\(w.line)W\(n)"
            starts[id] = w.sFrame ?? Int((w.s * Double(fps)).rounded())
        }
        return starts
    }

    static func resolve(_ beats: [String: JSONValue], starts: [String: Int]) throws -> (beats: [String: JSONValue], changed: Bool) {
        var out = beats
        var changed = false
        for (name, value) in beats where name != "$schema" && name != "version" {
            guard case .object(var beat) = value else { throw StageError.validation("beat \(name) must be an object") }
            guard let anchor = beat["anchor"]?.stringValueForStatus else { continue }
            guard let start = starts[anchor] else {
                throw StageError.validation("beat \(name): anchor \(anchor) is not a word id")
            }
            let lead = beat["lead"]?.intValueForStatus ?? 0
            let ramp = beat["ramp"]?.boolValueForStatus ?? (lead > 3)
            let maxLead = ramp ? 10 : 3
            guard (0...maxLead).contains(lead) else {
                throw StageError.validation("beat \(name): lead \(lead) outside 0...\(maxLead)")
            }
            let frame = start - lead
            guard frame >= 0 else { throw StageError.validation("beat \(name): resolves before frame 0") }
            if beat["frame"]?.intValueForStatus != frame {
                beat["frame"] = .int(frame)
                out[name] = .object(beat)
                changed = true
            }
        }
        return (out, changed)
    }
}
