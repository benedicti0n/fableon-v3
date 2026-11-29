import Testing
import Foundation
@testable import FablionCore

private let words = [
    WordTiming(line: 6, w: "मिट्टी", s: 30.491, e: 31.0, id: nil, sFrame: nil, eFrame: nil),
    WordTiming(line: 6, w: "आज", s: 31.071, e: 31.4, id: nil, sFrame: nil, eFrame: nil),
]

private func beat(_ anchor: String, lead: Int, ramp: Bool = false, frame: Int? = nil) -> JSONValue {
    var o: [String: JSONValue] = ["anchor": .string(anchor), "lead": .int(lead)]
    if ramp { o["ramp"] = .bool(true) }
    if let frame { o["frame"] = .int(frame) }
    return .object(o)
}

@Test func beatAnchorResolvesFromWordStart() throws {
    let starts = BeatResolver.starts(words: words, fps: 30)
    #expect(starts["L6W1"] == 932)
    let result = try BeatResolver.resolve(["QUAKE": beat("L6W1", lead: 3)], starts: starts)
    #expect(result.changed)
    #expect(result.beats["QUAKE"]?.objectValue?["frame"]?.intValueForStatus == 929)
}

@Test func beatFrameIsStableWhenAlreadyCorrect() throws {
    let starts = BeatResolver.starts(words: words, fps: 30)
    let result = try BeatResolver.resolve(["QUAKE": beat("L6W1", lead: 3, frame: 929)], starts: starts)
    #expect(!result.changed)
}

@Test func beatLeadRangesAndRamp() throws {
    let starts = BeatResolver.starts(words: words, fps: 30)
    let auto = try BeatResolver.resolve(["X": beat("L6W1", lead: 5)], starts: starts)
    #expect(auto.beats["X"]?.objectValue?["frame"]?.intValueForStatus == 927)
    let ramped = try BeatResolver.resolve(["X": beat("L6W1", lead: 5, ramp: true)], starts: starts)
    #expect(ramped.beats["X"]?.objectValue?["frame"]?.intValueForStatus == 927)
}

@Test func beatRejectsUnknownAnchor() throws {
    let starts = BeatResolver.starts(words: words, fps: 30)
    #expect(throws: StageError.self) {
        try BeatResolver.resolve(["X": beat("L9W9", lead: 1)], starts: starts)
    }
}
