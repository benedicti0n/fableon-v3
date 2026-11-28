import Foundation

public struct MuxQAStage: Stage {
    public let id = "S13"
    public let title = "Mux + QA"
    public var dependencies: [String] { ["S9", "S12"] }
    public var engineScoped: Bool { true }
    public init() {}

    public func inputs(_ project: Project, _ paths: Paths) throws -> [URL] {
        ["09_render/video_silent.mp4", "12_mix/mix.wav", "13_qa/planned.json"].map { projectURL(project, $0) }
    }
    public func config(_ project: Project, _ paths: Paths) -> JSONValue {
        .object(["aac": .string("320k"), "sample_rate": .int(48000), "qa": .string("short_qa.py")])
    }
    public func outputs(_ project: Project, _ paths: Paths) -> [URL] {
        [projectURL(project, "final.mp4"), projectURL(project, "13_qa/report.md")]
    }

    private func capture(_ pattern: String, in text: String) -> String? {
        guard let re = try? NSRegularExpression(pattern: pattern, options: [.dotMatchesLineSeparators]) else { return nil }
        let ns = text as NSString
        guard let m = re.firstMatch(in: text, range: NSRange(location: 0, length: ns.length)), m.numberOfRanges > 1 else { return nil }
        return ns.substring(with: m.range(at: 1)).trimmingCharacters(in: .whitespacesAndNewlines)
    }

    public func run(_ ctx: StageContext) async throws {
        let planned = ctx.url("13_qa/planned.json")
        guard FileManager.default.fileExists(atPath: planned.path) else {
            throw StageError.validation("13_qa/planned.json is required (generated from the shot table)")
        }
        let final = ctx.url("final.mp4")
        let qaDir = ctx.url("13_qa")
        try FileManager.default.createDirectory(at: qaDir, withIntermediateDirectories: true)
        try await ctx.sh("ffmpeg -y -v error -i \"\(ctx.url("09_render/video_silent.mp4").path)\" -i \"\(ctx.url("12_mix/mix.wav").path)\" -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 320k -ar 48000 -shortest -movflags +faststart \"\(final.path)\"", timeout: 600)
        try await ctx.sh("\"$PY\" engine/scripts/short_qa.py \"\(final.path)\" \"\(qaDir.path)\" \"\(planned.path)\"", timeout: 900)

        let reportURL = qaDir.appendingPathComponent("report.md")
        let report = (try? String(contentsOf: reportURL, encoding: .utf8)) ?? ""
        guard !report.isEmpty else { throw StageError.missingOutput(reportURL.path) }

        let clock: Clock = try decodeFile(Clock.self, "04_timing/clock.json", ctx)
        let expectedSpec = "\(ctx.project.width)x\(ctx.project.height) \(ctx.project.fps)/1 fps, \(clock.total) frames"
        guard report.contains("SPECS " + expectedSpec) else {
            throw StageError.validation("QA report does not contain SPECS \(expectedSpec)")
        }
        for (label, pattern) in [
            ("black", "black \\[([^\\]]*)\\]"),
            ("white", "unplanned white \\[([^\\]]*)\\]"),
            ("frozen", "frozen spans >=12f \\[([^\\]]*)\\]"),
            ("pops", "POPS[^:]*: \\[([^\\]]*)\\]"),
        ] {
            if let value = capture(pattern, in: report), !value.isEmpty {
                throw StageError.validation("QA found \(label): \(value)")
            }
        }
        if let lufs = capture("I:\\s*(-?[0-9.]+) LUFS", in: report).flatMap(Double.init), abs(lufs + 15.0) > 0.1 {
            throw StageError.validation("QA loudness \(lufs) LUFS is outside -15 ±0.1")
        }
        if let peak = capture("Peak:\\s*(-?[0-9.]+) dBFS", in: report).flatMap(Double.init), peak > -1.0 {
            throw StageError.validation("QA peak \(peak) dBFS is above -1.0")
        }
        ctx.log("QA clean: \(expectedSpec)")
    }
}
