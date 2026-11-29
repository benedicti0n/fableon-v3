import Foundation
import ArgumentParser
import FablionCore

/// One persisted director conversation, then the three authoring steps.
struct AIDirector: AsyncParsableCommand {
    static let configuration = CommandConfiguration(commandName: "director", abstract: "Author beats, shots, scene, tracks, cast and fx through one director conversation.")
    @Argument var project: String
    @Option(help: "Model profile override.") var profile: String?

    func run() async throws {
        let root = projectURL(project)
        let paths = try Paths.detect()
        let gw = try LLMGateway(paths: paths, projectRoot: root, profile: profile)
        let sidecar = Sidecar(root: paths.repoRoot)
        let read = { (rel: String) throws -> String in
            try String(contentsOf: root.appendingPathComponent(rel), encoding: .utf8)
        }
        let script = try read("02_script/script.json")
        let words = try read("04_timing/words.json")
        let clock = try read("04_timing/clock.json")
        let total = (try JSONSerialization.jsonObject(with: Data(clock.utf8)) as? [String: Any])?["total"] as? Int ?? 0
        let catalog = (try? String(contentsOf: paths.repoRoot.appendingPathComponent("docs/catalog.json"), encoding: .utf8)) ?? "{}"
        let authoring = (try? String(contentsOf: paths.repoRoot.appendingPathComponent("docs/AUTHORING.md"), encoding: .utf8)) ?? ""
        let pisa = paths.repoRoot.appendingPathComponent("projects/pisa")
        let pisaBeats = (try? String(contentsOf: pisa.appendingPathComponent("05_shots/beats.json"), encoding: .utf8)) ?? "{}"
        let pisaShotsDoc = (try? JSONSerialization.jsonObject(with: Data(contentsOf: pisa.appendingPathComponent("05_shots/shots.json")))) as? [String: Any] ?? [:]
        let pisaShotList = (pisaShotsDoc["shots"] as? [[String: Any]] ?? []).prefix(3).map { $0 }
        let pisaShots: [String: Any] = ["version": 1, "shots": pisaShotList]
        let pisaSceneDoc = (try? JSONSerialization.jsonObject(with: Data(contentsOf: pisa.appendingPathComponent("06_scene/scene.json")))) as? [String: Any] ?? [:]
        let pisaPieceList = (pisaSceneDoc["pieces"] as? [[String: Any]] ?? []).prefix(3).map { $0 }
        let pisaScene: [String: Any] = ["version": 1, "pieces": pisaPieceList]
        let pisaTracksDoc = (try? JSONSerialization.jsonObject(with: Data(contentsOf: pisa.appendingPathComponent("06_scene/tracks.json")))) as? [String: Any] ?? [:]
        let pisaDefaultTracks = (pisaTracksDoc["tracks"] as? [String: Any])?["default"] ?? [:]
        let pisaTracks: [String: Any] = ["version": 1, "fps": 30, "tracks": ["default": pisaDefaultTracks]]
        let pisaCastDoc = (try? JSONSerialization.jsonObject(with: Data(contentsOf: pisa.appendingPathComponent("07_cast/cast.json")))) as? [String: Any] ?? [:]
        let pisaCast: [String: Any] = ["version": 1, "shots": ["1": (pisaCastDoc["shots"] as? [String: Any])?["1"] ?? [:]]]
        let pisaFx = (try? String(contentsOf: pisa.appendingPathComponent("07_cast/fx.json"), encoding: .utf8)) ?? "{}"

        var system = "# Director rules\n\n" + authoring
        system += "\n\n# Catalog\n\n" + catalog

        let session = try DirectorSession(root: root, gateway: gw, system: system)
        let wordsLines = try wordLines(Data(words.utf8))
        let exemplar = (try? String(contentsOf: paths.repoRoot.appendingPathComponent("docs/exemplars/pisa-plan.md"), encoding: .utf8)) ?? ""
        let cardsPrompt = try fill("director_cards", paths: paths, [
            "script": script, "words": wordsLines, "catalog": catalog, "exemplar": exemplar,
        ])
        let cardsObj = try await session.step(task: "director_shots", prompt: cardsPrompt, schema: "schemas/story_cards.schema.json")
        try writeJSON(.object(cardsObj), to: root.appendingPathComponent("05_shots/plan.json"))
        print("director: wrote plan.json")
        let story = try await sidecar.run("npx tsx engine/scripts/story_check.mts \"\(root.appendingPathComponent("05_shots/plan.json").path)\"", timeout: 120) { print($0) }
        guard story.exitCode == 0 else { throw ValidationError("story cards failed the rubric; not authoring shots") }

        let shotPrompt = try fill("director_shots", paths: paths, [
            "script": script, "words": wordsLines, "catalog": catalog, "total": "\(total)",
            "cards": pretty(.object(cardsObj)),
            "examples": "Beats:\n\(pisaBeats)\n\nShots:\n\(pretty(.from(pisaShots)))",
        ])
        var shotsObj = try await session.step(task: "director_shots", prompt: shotPrompt, schema: "schemas/director_shots.schema.json")
        normalize(&shotsObj, keys: ["beats", "shots"])
        try writeJSON(shotsObj["beats"], to: root.appendingPathComponent("05_shots/beats.json"))
        try writeJSON(shotsObj["shots"], to: root.appendingPathComponent("05_shots/shots.json"))
        print("director: wrote beats.json and shots.json")

        let scenePrompt = try fill("director_scene", paths: paths, [
            "beats": pretty(shotsObj["beats"] ?? .object([:])), "shots": pretty(shotsObj["shots"] ?? .object([:])),
            "catalog": catalog, "examples": "Scene:\n\(pretty(.from(pisaScene)))\n\nTracks:\n\(pretty(.from(pisaTracks)))",
        ])
        var sceneObj = try await session.step(task: "director_scene", prompt: scenePrompt, schema: "schemas/director_scene.schema.json")
        normalize(&sceneObj, keys: ["scene", "tracks"])
        fixTracks(&sceneObj)
        try writeJSON(sceneObj["scene"], to: root.appendingPathComponent("06_scene/scene.json"))
        try writeJSON(sceneObj["tracks"], to: root.appendingPathComponent("06_scene/tracks.json"))
        print("director: wrote scene.json and tracks.json")

        let castPrompt = try fill("director_cast", paths: paths, [
            "beats": pretty(shotsObj["beats"] ?? .object([:])), "shots": pretty(shotsObj["shots"] ?? .object([:])),
            "fx": fxCatalog(paths: paths), "examples": "Cast:\n\(pretty(.from(pisaCast)))\n\nFX:\n\(pisaFx)",
        ])
        var castObj = try await session.step(task: "director_cast", prompt: castPrompt, schema: "schemas/director_cast.schema.json")
        normalize(&castObj, keys: ["cast", "fx"])
        try writeJSON(castObj["cast"], to: root.appendingPathComponent("07_cast/cast.json"))
        try writeJSON(castObj["fx"], to: root.appendingPathComponent("07_cast/fx.json"))
        print("director: wrote cast.json and fx.json")

        try writePlan(root: root, shots: shotsObj["shots"])
        let consistency = try await sidecar.run("npx tsx engine/scripts/consistency_check.mts \"\(root.appendingPathComponent("05_shots/plan.json").path)\" \"\(root.appendingPathComponent("05_shots/shots.json").path)\" \"\(root.appendingPathComponent("07_cast/cast.json").path)\" \"\(root.appendingPathComponent("06_scene/scene.json").path)\"", timeout: 120) { print($0) }
        guard consistency.exitCode == 0 else { throw ValidationError("film data does not match the story cards") }
        let valid = try await sidecar.run("node engine/scripts/validate.mjs \"\(root.path)\"", timeout: 180) { print($0) }
        guard valid.exitCode == 0 else { throw ValidationError("director output failed validation") }
        print("director: validated")
    }

    private func normalize(_ obj: inout [String: JSONValue], keys: [String]) {
        for key in keys {
            guard case .object(var doc)? = obj[key] else { continue }
            if doc["version"] == nil { doc["version"] = .int(1) }
            obj[key] = .object(doc)
        }
    }

    private func fixTracks(_ obj: inout [String: JSONValue]) {
        guard case .object(var tracksDoc)? = obj["tracks"], case .object(var byShot)? = tracksDoc["tracks"] else { return }
        for (shot, value) in byShot {
            guard case .object(var fields) = value else { continue }
            for (field, fv) in fields {
                guard case .array(var segs) = fv else { continue }
                for i in segs.indices {
                    guard case .object(var seg) = segs[i] else { continue }
                    for k in ["a", "b"] where seg[k]?.boolValueForStatus != nil {
                        seg[k] = .int(seg[k]!.boolValueForStatus! ? 1 : 0)
                    }
                    for k in ["from", "to"] where seg[k]?.boolValueForStatus != nil {
                        seg[k] = .int(seg[k]!.boolValueForStatus! ? 1 : 0)
                    }
                    segs[i] = .object(seg)
                }
                fields[field] = .array(segs)
            }
            byShot[shot] = .object(fields)
        }
        tracksDoc["tracks"] = .object(byShot)
        obj["tracks"] = .object(tracksDoc)
    }

    private func fill(_ name: String, paths: Paths, _ vars: [String: String]) throws -> String {
        var text = try String(contentsOf: paths.repoRoot.appendingPathComponent("prompts/\(name).md"), encoding: .utf8)
        for (k, v) in vars { text = text.replacingOccurrences(of: "{{\(k)}}", with: v) }
        return text
    }

    private func pretty(_ v: JSONValue) -> String {
        let data = (try? JSONEncoder.pretty.encode(v)) ?? Data()
        return String(data: data, encoding: .utf8) ?? "{}"
    }

    private func writeJSON(_ v: JSONValue?, to url: URL) throws {
        guard let v else { throw ValidationError("missing director output for \(url.lastPathComponent)") }
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try JSONEncoder.pretty.encode(v).write(to: url, options: .atomic)
    }

    private func wordLines(_ data: Data) throws -> String {
        guard let arr = try JSONSerialization.jsonObject(with: data) as? [[String: Any]] else { return "" }
        return arr.compactMap { w in
            guard let id = w["id"] as? String, let word = w["w"] as? String, let f = w["s_frame"] as? Int else { return nil }
            return "\(id)\t\(word)\t\(f)"
        }.joined(separator: "\n")
    }

    private func fxCatalog(paths: Paths) -> String {
        guard let data = try? Data(contentsOf: paths.repoRoot.appendingPathComponent("docs/catalog.json")),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return "{}" }
        return pretty(.from(obj["fx"] ?? []))
    }

    private func writePlan(root: URL, shots: JSONValue?) throws {
        guard let shots, let obj = shots.objectValue, case .array(let list) = obj["shots"] ?? .array([]) else { return }
        var md = "# Shot plan\n\n| shot | frames | camera | subjects |\n|---:|---|---|---|\n"
        for s in list {
            guard let o = s.objectValue else { continue }
            let id = o["id"]?.intValueForStatus ?? 0
            let a = o["a"]?.intValueForStatus ?? 0, b = o["b"]?.intValueForStatus ?? 0
            let cam = (o["cams"]?.arrayValue?.first?.objectValue?["kind"]?.stringValueForStatus) ?? "?"
            let subj = (o["subjects"]?.arrayValue ?? []).compactMap(\.stringValueForStatus).joined(separator: ", ")
            md += "| \(id) | \(a)–\(b) | \(cam) | \(subj) |\n"
        }
        try md.write(to: root.appendingPathComponent("05_shots/plan.md"), atomically: true, encoding: .utf8)
    }
}

final class DirectorSession {
    let root: URL
    let gateway: LLMGateway
    var messages: [LLMMessage]

    init(root: URL, gateway: LLMGateway, system: String) throws {
        self.root = root; self.gateway = gateway
        self.messages = [LLMMessage(role: "system", text: system)]
        try append("system", system)
    }

    func step(task: String, prompt: String, schema: String) async throws -> [String: JSONValue] {
        messages.append(LLMMessage(role: "user", text: prompt))
        try append("user", prompt)
        let result = try await gateway.completeJSON(task: task, messages: messages, schema: schema,
                                                    templateHash: LLMGateway.hash(prompt), maxRepairs: 2)
        messages.append(LLMMessage(role: "assistant", text: result.text))
        try append("assistant", result.text)
        guard let obj = try JSONSerialization.jsonObject(with: Data(result.text.utf8)) as? [String: Any] else {
            throw ValidationError("\(task) did not return a JSON object")
        }
        return obj.mapValues { JSONValue.from($0) }
    }

    private func append(_ role: String, _ text: String) throws {
        let url = root.appendingPathComponent("llm/director.jsonl")
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        let line = try JSONSerialization.data(withJSONObject: ["role": role, "text": text], options: [.sortedKeys]) + Data("\n".utf8)
        if FileManager.default.fileExists(atPath: url.path), let h = try? FileHandle(forWritingTo: url) {
            defer { try? h.close() }
            try h.seekToEnd(); try h.write(contentsOf: line)
        } else {
            try line.write(to: url, options: .atomic)
        }
    }
}

extension JSONEncoder {
    static var pretty: JSONEncoder {
        let e = JSONEncoder(); e.outputFormatting = [.prettyPrinted, .sortedKeys]; return e
    }
}

extension JSONValue {
    var arrayValue: [JSONValue]? { if case .array(let a) = self { return a }; return nil }
}
