import Testing
import Foundation
@testable import FablionCore

@Test func sixtySecondBudgetIsAboutFourteenLines() {
    let b = Budget.script(targetSeconds: 60, pace: 1.12, voice: ["lead_s": 0.25, "tail_s": 1.304,
        "hindi_chars_per_speech_second": 13.686, "pause_table_s": [0.45, 0.30, 0.35, 0.35, 0.30, 0.40]])
    #expect(b.linesMin == 14)
    #expect(b.charsMin >= 670 && b.charsMax <= 810)
    #expect(b.shotsMin >= 24 && b.shotsMax <= 34)
}

@Test func thirtyTwoSecondBudgetStillFitsPisa() {
    let b = Budget.script(targetSeconds: 32, pace: 1.12, voice: ["lead_s": 0.25, "tail_s": 1.304,
        "hindi_chars_per_speech_second": 13.686, "pause_table_s": [0.45, 0.30, 0.35, 0.35, 0.30, 0.40]])
    #expect(b.linesMin == 7)
    #expect(416 >= b.charsMin && 416 <= b.charsMax)
}
