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
        let budget = Budget.load(repoRoot: paths.repoRoot, projectRoot: root)
        let cardsMin = max(4, budget.linesMin), cardsMax = max(cardsMin + 2, budget.linesMax + 2)

        var system = "# Director rules\n\n" + authoring
        system += "\n\n# Catalog\n\n" + catalog

        let session = try DirectorSession(root: root, gateway: gw, system: system)
        let wordsLines = try wordLines(Data(words.utf8))
        let exemplar = (try? String(contentsOf: paths.repoRoot.appendingPathComponent("docs/exemplars/pisa-plan.md"), encoding: .utf8)) ?? ""
        let cardsPrompt = try fill("director_cards", paths: paths, [
            "script": script, "words": wordsLines, "catalog": catalog, "exemplar": exemplar,
            "cards_min": "\(cardsMin)", "cards_max": "\(cardsMax)", "target_seconds": "\(Int(budget.targetSeconds))",
        ])
        var cardsObj = try await session.step(task: "director_shots", prompt: cardsPrompt, schema: "schemas/story_cards.schema.json")
        fixCards(&cardsObj)
        if total > 0, case .array(var cards)? = cardsObj["cards"], let last = cards.indices.last, case .object(var lc) = cards[last] {
            lc["b"] = .int(total); cards[last] = .object(lc); cardsObj["cards"] = .array(cards)
        }
        try writeJSON(.object(cardsObj), to: root.appendingPathComponent("05_shots/plan.json"))
        print("director: wrote plan.json")
        let story = try await sidecar.run("npx tsx engine/scripts/story_check.mts \"\(root.appendingPathComponent("05_shots/plan.json").path)\"", timeout: 120) { print($0) }
        guard story.exitCode == 0 else { throw ValidationError("story cards failed the rubric; not authoring shots") }

        let criticPrompt = try fill("story_critic", paths: paths, ["cards": pretty(.object(cardsObj))])
        let critic = try await gw.completeJSON(task: "script_review", messages: [LLMMessage(role: "user", text: criticPrompt)],
                                               schema: "schemas/story_critic.schema.json", templateHash: LLMGateway.hash(criticPrompt))
        try Data(critic.text.utf8).write(to: root.appendingPathComponent("05_shots/plan.critic.json"))
        let criticDoc = try JSONDecoder().decode(CriticDoc.self, from: Data(critic.text.utf8))
        let weak = criticDoc.scores.filter { min($0.story, $0.joke, $0.characters, $0.variety) < 3 }
        guard criticDoc.mean >= 4, weak.isEmpty else {
            let fixes = weak.flatMap { $0.fixes }.joined(separator: "; ")
            throw ValidationError("story cards failed the critic (mean \(criticDoc.mean)): \(fixes)")
        }
        print("director: story critic mean \(criticDoc.mean)")

        let shotPrompt = try fill("director_shots", paths: paths, [
            "script": script, "words": wordsLines, "catalog": catalog, "total": "\(total)",
            "shots_min": "\(budget.shotsMin)", "shots_max": "\(budget.shotsMax)", "target_seconds": "\(Int(budget.targetSeconds))",
            "cards": pretty(.object(cardsObj)),
            "examples": "Beats:\n\(pisaBeats)\n\nShots:\n\(pretty(.from(pisaShots)))",
        ])
        var shotsObj = try await session.step(task: "director_shots", prompt: shotPrompt, schema: "schemas/director_shots.schema.json")
        normalize(&shotsObj, keys: ["beats", "shots"])
        fixNumbers(&shotsObj)
        fixShots(&shotsObj)
        try writeJSON(shotsObj["beats"], to: root.appendingPathComponent("05_shots/beats.json"))
        try writeJSON(shotsObj["shots"], to: root.appendingPathComponent("05_shots/shots.json"))
        print("director: wrote beats.json and shots.json")

        let scenePrompt = try fill("director_scene", paths: paths, [
            "beats": pretty(shotsObj["beats"] ?? .object([:])), "shots": pretty(shotsObj["shots"] ?? .object([:])),
            "catalog": catalog, "examples": "Scene:\n\(pretty(.from(pisaScene)))\n\nTracks:\n\(pretty(.from(pisaTracks)))",
        ])
        var sceneObj = try await session.step(task: "director_scene", prompt: scenePrompt, schema: "schemas/director_scene.schema.json")
        normalize(&sceneObj, keys: ["scene", "tracks"])
        fixNumbers(&sceneObj)
        fixTracks(&sceneObj)
        fixTracksFromCards(&sceneObj, cards: cardsObj)
        try writeJSON(sceneObj["scene"], to: root.appendingPathComponent("06_scene/scene.json"))
        try writeJSON(sceneObj["tracks"], to: root.appendingPathComponent("06_scene/tracks.json"))
        print("director: wrote scene.json and tracks.json")

        let castPrompt = try fill("director_cast", paths: paths, [
            "beats": pretty(shotsObj["beats"] ?? .object([:])), "shots": pretty(shotsObj["shots"] ?? .object([:])),
            "fx": fxCatalog(paths: paths), "examples": "Cast:\n\(pretty(.from(pisaCast)))\n\nFX:\n\(pisaFx)",
        ])
        var castObj = try await session.step(task: "director_cast", prompt: castPrompt, schema: "schemas/director_cast.schema.json")
        normalize(&castObj, keys: ["cast", "fx"])
        fixNumbers(&castObj)
        fixCast(&castObj)
        try writeJSON(castObj["cast"], to: root.appendingPathComponent("07_cast/cast.json"))
        try writeJSON(castObj["fx"], to: root.appendingPathComponent("07_cast/fx.json"))
        print("director: wrote cast.json and fx.json")

        try writePlan(root: root, shots: shotsObj["shots"])
        try rewriteCameras(root: root, cards: cardsObj, shots: &shotsObj, total: total)
        var consistency = try await sidecar.run("npx tsx engine/scripts/consistency_check.mts \"\(root.appendingPathComponent("05_shots/plan.json").path)\" \"\(root.appendingPathComponent("05_shots/shots.json").path)\" \"\(root.appendingPathComponent("07_cast/cast.json").path)\" \"\(root.appendingPathComponent("06_scene/scene.json").path)\"", timeout: 120) { print($0) }
        if consistency.exitCode != 0 {
            try repairConsistency(root: root, cards: cardsObj)
            consistency = try await sidecar.run("npx tsx engine/scripts/consistency_check.mts \"\(root.appendingPathComponent("05_shots/plan.json").path)\" \"\(root.appendingPathComponent("05_shots/shots.json").path)\" \"\(root.appendingPathComponent("07_cast/cast.json").path)\" \"\(root.appendingPathComponent("06_scene/scene.json").path)\"", timeout: 120) { print($0) }
        }
        guard consistency.exitCode == 0 else { throw ValidationError("film data does not match the story cards") }
        let valid = try await sidecar.run("node engine/scripts/validate.mjs \"\(root.path)\"", timeout: 180) { print($0) }
        guard valid.exitCode == 0 else { throw ValidationError("director output failed validation") }
        print("director: validated")
    }

    private func rewriteCameras(root: URL, cards: [String: JSONValue], shots: inout [String: JSONValue], total: Int) throws {
        guard case .object(var sdoc)? = shots["shots"], case .array(var list)? = sdoc["shots"] else { return }
        let cardsList = (cards["cards"]?.arrayValue ?? []).compactMap(\.objectValue)
        let castDoc = (try? JSONSerialization.jsonObject(with: Data(contentsOf: root.appendingPathComponent("07_cast/cast.json")))) as? [String: Any] ?? [:]
        for i in list.indices {
            guard case .object(var sh) = list[i], let a = sh["a"]?.intValueForStatus, let b = sh["b"]?.intValueForStatus else { continue }
            guard i < cardsList.count else { continue }
            let card = cardsList[i]
            if let ca = card["a"]?.intValueForStatus { sh["a"] = .int(ca) }
            if let cb = card["b"]?.intValueForStatus { sh["b"] = .int(cb) }
            if i == cardsList.count - 1, total > 0 { sh["b"] = .int(total) }
            let subject = card["subject"]?.stringValueForStatus ?? "campanile"
            let size = card["size"]?.stringValueForStatus ?? "wide"
            let dist0 = card["distance_m"]?.intValueForStatus ?? 40
            let factor: Double = ["close", "insert"].contains(size) ? 1.0 : size == "medium" ? 1.4 : size == "aerial" ? 3.0 : 2.2
            var dist = max(8, min(240, Double(dist0) * factor))
            let heightOf: (String) -> Double = { sub in
                if sub == "cat" { return 0.6 }
                if sub == "pigeon" { return 0.3 }
                if ["official","caretaker","venetianMan","venetianWoman","townsfolk","builder","officer","crowd"].contains(sub) { return 1.75 }
                return 2.0
            }
            let fill: Double = ["close","insert"].contains(size) ? 0.55 : size == "medium" ? 0.34 : size == "aerial" ? 0.08 : 0.2
            var target: JSONValue = .array([.int(0), .int(2), .int(8)])
            let action = (card["action"]?.stringValueForStatus ?? "").lowercased()
            if subject == "campanile" {
                if action.contains("crack") || action.contains("peel") || action.contains("lean") || action.contains("detach") {
                    target = .string("campanile.northCrack"); dist = max(24, dist * 2)
                } else if action.contains("collapse") || action.contains("fall") || action.contains("drop") || action.contains("rubble") || action.contains("dust") {
                    target = .string("campanile.top"); dist = max(90, dist * 4)
                } else {
                    target = .array([.int(0), .int(25), .int(0)]); dist = max(100, dist * 3)
                }
            }
            else if subject.hasPrefix("campanile.") { target = .string(subject) }
            else if subject == "basilica" { target = .array([.int(-48), .int(18), .int(-32)]) }
            else if subject == "pavedSquare" || subject == "piazza" { target = .array([.int(0), .int(0), .int(12)]) }
            else {
                let castShots = (castDoc["shots"] as? [String: Any]) ?? [:]
                let shotKey = String(sh["id"]?.intValueForStatus ?? i + 1)
                let ordered = ([castShots[shotKey]] + castShots.values.filter { ($0 as? [String: Any])?["actors"] != nil }).compactMap { $0 as? [String: Any] }
                for cs in ordered {
                    guard let actors = cs["actors"] as? [[String: Any]] else { continue }
                    if let actor = actors.first(where: { ($0["outfit"] as? String) == subject }), let at = actor["at"] as? [Double], at.count == 3 {
                        let h = heightOf(subject)
                        target = .array([.double(at[0]), .double(at[1] + h * 0.55), .double(at[2])])
                        dist = max(1.2, min(60, h / (0.828 * fill)))
                        break
                    }
                }
            }
            let chars = (card["characters"]?.arrayValue ?? []).compactMap(\.stringValueForStatus)
            sh["subjects"] = .array(([subject] + chars).map { .string($0) })
            let az = 20 + (sh["id"]?.intValueForStatus ?? i + 1) * 28
            let mid = a + max(8, (b - a) / 2)
            sh["cams"] = .array([
                .object(["f": .int(a), "kind": .string("frame"), "target": target, "dist": .double(dist),
                         "az_deg": .int(az), "el_deg": .int(5), "fov": .int(45),
                         "push": .object(["from": .int(a), "rate": .double(0.004)])]),
                .object(["f": .int(mid), "kind": .string("frame"), "target": target, "dist": .double(dist * 1.12),
                         "az_deg": .int(az + 10), "el_deg": .int(7), "fov": .int(45), "dur": .int(max(8, b - mid))]),
            ])
            list[i] = .object(sh)
        }
        for card in cardsList {
            let ca = card["a"]?.intValueForStatus ?? 0, cb = card["b"]?.intValueForStatus ?? 0
            guard let subject = card["subject"]?.stringValueForStatus else { continue }
            let chars = (card["characters"]?.arrayValue ?? []).compactMap(\.stringValueForStatus)
            let idxs = list.indices.filter {
                guard case .object(let sh) = list[$0] else { return false }
                let a = sh["a"]?.intValueForStatus ?? 0, b = sh["b"]?.intValueForStatus ?? 0
                return a < cb && b > ca
            }
            let has = idxs.contains { idx in
                guard case .object(let sh) = list[idx], case .array(let subs)? = sh["subjects"] else { return false }
                return subs.contains { $0.stringValueForStatus == subject }
            }
            if !has, let first = idxs.first, case .object(var sh) = list[first] {
                var subs = (sh["subjects"]?.arrayValue ?? []).compactMap(\.stringValueForStatus)
                subs.insert(subject, at: 0)
                for c in chars where !subs.contains(c) { subs.append(c) }
                sh["subjects"] = .array(subs.map { .string($0) })
                list[first] = .object(sh)
            }
        }
        var shakes: [JSONValue] = []
        for item in list {
            guard case .object(let sh) = item, let a = sh["a"]?.intValueForStatus, let b = sh["b"]?.intValueForStatus else { continue }
            shakes.append(.object(["from": .int(a), "to": .int(b), "gain": .double(0.05), "rampIn": .int(2), "rampOut": .int(2)]))
        }
        sdoc["shakes"] = .array(shakes)
        sdoc["shots"] = .array(list); shots["shots"] = .object(sdoc)
        let enc = JSONEncoder(); enc.outputFormatting = [.prettyPrinted, .sortedKeys]
        try enc.encode(shots["shots"] ?? .object([:])).write(to: root.appendingPathComponent("05_shots/shots.json"), options: .atomic)
        print("director: rewrote cameras from the cards")
    }

    private func repairConsistency(root: URL, cards: [String: JSONValue]) throws {
        func load(_ rel: String) throws -> [String: Any] {
            let data = try Data(contentsOf: root.appendingPathComponent(rel))
            return (try JSONSerialization.jsonObject(with: data) as? [String: Any]) ?? [:]
        }
        var shotsDoc = try load("05_shots/shots.json")
        var castDoc = try load("07_cast/cast.json")
        var shots = (shotsDoc["shots"] as? [[String: Any]]) ?? []
        var castShots = (castDoc["shots"] as? [String: Any]) ?? [:]
        let cardList = (cards["cards"]?.arrayValue ?? []).compactMap(\.objectValue)
        var maxId = 0
        for value in castShots.values {
            guard let cs = value as? [String: Any], let actors = cs["actors"] as? [[String: Any]] else { continue }
            for actor in actors { if let id = actor["id"] as? Int { maxId = max(maxId, id) } }
        }
        var nextId = maxId + 1
        for card in cardList {
            guard let a = card["a"]?.intValueForStatus, let b = card["b"]?.intValueForStatus,
                  let subject = card["subject"]?.stringValueForStatus else { continue }
            let overlaps = shots.indices.filter {
                let sa = shots[$0]["a"] as? Int ?? 0, sb = shots[$0]["b"] as? Int ?? 0
                return sa < b && sb > a
            }
            guard let first = overlaps.first else { continue }
            var subjects = (shots[first]["subjects"] as? [String]) ?? []
            if !subjects.contains(where: { $0 == subject || $0.hasPrefix(subject + ".") }) {
                subjects.append(subject); shots[first]["subjects"] = subjects
            }
            let chars = (card["characters"]?.arrayValue ?? []).compactMap(\.stringValueForStatus)
            for ch in chars {
                let covered = overlaps.contains { idx in
                    let key = String(shots[idx]["id"] as? Int ?? idx + 1)
                    let actors = ((castShots[key] as? [String: Any])?["actors"] as? [[String: Any]]) ?? []
                    return actors.contains { ($0["outfit"] as? String) == ch }
                }
                if covered { continue }
                let key = String(shots[first]["id"] as? Int ?? first + 1)
                var cs = (castShots[key] as? [String: Any]) ?? [:]
                var actors = (cs["actors"] as? [[String: Any]]) ?? []
                let mode = ch == "cat" ? "sit" : "stand"
                actors.append(["id": nextId, "outfit": ch, "variant": 0, "okey": "\(ch)\(nextId)", "at": [-2.0 + Double(nextId % 5), 0, 8], "pose": ["mode": mode], "expr": "neutral"])
                nextId += 1
                cs["actors"] = actors; castShots[key] = cs
            }
        }
        shotsDoc["shots"] = shots; castDoc["shots"] = castShots
        try JSONSerialization.data(withJSONObject: shotsDoc, options: [.prettyPrinted, .sortedKeys]).write(to: root.appendingPathComponent("05_shots/shots.json"))
        try JSONSerialization.data(withJSONObject: castDoc, options: [.prettyPrinted, .sortedKeys]).write(to: root.appendingPathComponent("07_cast/cast.json"))
        print("director: repaired subjects and cast to match the cards")
    }

    private func fixNumbers(_ obj: inout [String: JSONValue]) {
        let numeric: Set<String> = ["version","id","a","b","f","lead","dist","az_deg","el_deg","height","fov","rate","punch","n","dur","from","to","at","size","shot","x","y","z","width","segments","repeat","count","variant","opacity","gain","amp","hz","cInf","rampIn","rampOut","inner","outer","tile"]
        let arrays: Set<String> = ["at", "size", "target", "velocity", "spots"]
        func walk(_ v: JSONValue, _ key: String) -> JSONValue {
            switch v {
            case .bool(let b): return (numeric.contains(key) || arrays.contains(key)) ? .int(b ? 1 : 0) : .bool(b)
            case .array(let a): return .array(a.map { walk($0, key) })
            case .object(let o):
                var out = o
                for (k, v) in o { out[k] = walk(v, k) }
                return .object(out)
            default: return v
            }
        }
        for (k, v) in obj { obj[k] = walk(v, k) }
    }

    private func fixCast(_ obj: inout [String: JSONValue]) {
        guard case .object(var doc)? = obj["cast"], case .object(var shots)? = doc["shots"] else { return }
        for (key, value) in shots {
            guard case .object(var cs) = value, case .array(var actors)? = cs["actors"] else { continue }
            for i in actors.indices {
                guard case .object(var a) = actors[i] else { continue }
                if case .array(let at)? = a["at"], at.count == 3 {
                    var x = at[0].doubleValueForStatus ?? 0, z = at[2].doubleValueForStatus ?? 8
                    x = max(-6, min(6, x)); z = max(6, min(14, z))
                    a["at"] = .array([.double(x), .double(0), .double(z)])
                }
                actors[i] = .object(a)
            }
            cs["actors"] = .array(actors); shots[key] = .object(cs)
        }
        doc["shots"] = .object(shots); obj["cast"] = .object(doc)
    }

    private func fixShots(_ obj: inout [String: JSONValue]) {
        let nums: Set<String> = ["id", "a", "b", "f", "lead", "dist", "az_deg", "el_deg", "height", "fov", "rate", "punch", "n", "dur", "from", "to"]
        func coerce(_ v: JSONValue) -> JSONValue {
            switch v {
            case .object(let o): return .object(o.mapValues { coerce($0) })
            case .array(let a): return .array(a.map { coerce($0) })
            case .bool(let b): return .int(b ? 1 : 0)
            default: return v
            }
        }
        func walk(_ v: JSONValue) -> JSONValue {
            guard case .object(let o) = v else { return v }
            var out = o
            for (k, val) in o {
                if nums.contains(k), case .bool(let b) = val { out[k] = .int(b ? 1 : 0) }
                else { out[k] = walk(val) }
            }
            return .object(out)
        }
        guard case .object(var doc)? = obj["shots"], case .array(var list)? = doc["shots"] else { return }
        for i in list.indices { list[i] = walk(list[i]) }
        for i in list.indices {
            guard case .object(var sh) = list[i] else { continue }
            sh["id"] = .int(i + 1)
            list[i] = .object(sh)
        }
        doc["shots"] = .array(list)
        obj["shots"] = .object(doc)
        _ = coerce
    }

    private func fixCards(_ obj: inout [String: JSONValue]) {
        guard case .array(var cards)? = obj["cards"] else { return }
        var prev = 0
        for i in cards.indices {
            guard case .object(var c) = cards[i] else { continue }
            c["id"] = .int(i + 1)
            let b = c["b"]?.boolValueForStatus == true ? 1 : c["b"]?.intValueForStatus ?? (prev + 80)
            c["a"] = .int(prev)
            c["b"] = .int(max(b, prev + 1))
            if c["distance_m"]?.boolValueForStatus != nil { c["distance_m"] = .double(c["distance_m"]!.boolValueForStatus! ? 1 : 0) }
            prev = max(b, prev + 1)
            cards[i] = .object(c)
        }
        obj["cards"] = .array(cards)
        if obj["version"] == nil { obj["version"] = .int(1) }
    }

    private func normalize(_ obj: inout [String: JSONValue], keys: [String]) {
        for key in keys {
            guard case .object(var doc)? = obj[key] else { continue }
            if doc["version"] == nil { doc["version"] = .int(1) }
            obj[key] = .object(doc)
        }
    }

    private func fixTracksFromCards(_ obj: inout [String: JSONValue], cards: [String: JSONValue]) {
        guard case .object(var tracksDoc)? = obj["tracks"], case .object(var byShot)? = tracksDoc["tracks"] else { return }
        let list = cards["cards"]?.arrayValue ?? []
        for (i, card) in list.enumerated() {
            guard let o = card.objectValue else { continue }
            let action = (o["action"]?.stringValueForStatus ?? "").lowercased()
            let a = o["a"]?.intValueForStatus ?? 0, b = o["b"]?.intValueForStatus ?? (a + 80)
            var fields: [String: JSONValue] = [
                "built": .array([.object(["from": .int(0), "kind": .string("const"), "a": .int(1)])]),
                "lean": .array([.object(["from": .int(0), "kind": .string("const"), "a": .int(0)])]),
            ]
            let ghost = action.contains("ghost") || action.contains("rubble") || action.contains("after")
            let falls = action.contains("collapse") || action.contains("fall") || action.contains("drop") || action.contains("dust")
            if ghost { fields["collapse"] = .array([.object(["from": .int(a), "kind": .string("const"), "a": .int(1)])]) }
            else if falls { fields["collapse"] = .array([.object(["from": .int(a), "kind": .string("smooth"), "to": .int(b), "a": .int(0), "b": .int(1)])]) }
            else { fields["collapse"] = .array([.object(["from": .int(a), "kind": .string("const"), "a": .int(0)])]) }
            if action.contains("crack") { fields["crack"] = .array([.object(["from": .int(a), "kind": .string("smooth"), "to": .int(b), "a": .int(0), "b": .int(1)])]) }
            else { fields["crack"] = .array([.object(["from": .int(a), "kind": .string("const"), "a": .int(0)])]) }
            byShot[String(i + 1)] = .object(fields)
        }
        tracksDoc["tracks"] = .object(byShot); obj["tracks"] = .object(tracksDoc)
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

struct CriticScore: Codable { var id: Int; var story: Int; var joke: Int; var characters: Int; var variety: Int; var fixes: [String] }
struct CriticDoc: Codable { var mean: Double; var scores: [CriticScore] }

extension JSONEncoder {
    static var pretty: JSONEncoder {
        let e = JSONEncoder(); e.outputFormatting = [.prettyPrinted, .sortedKeys]; return e
    }
}

extension JSONValue {
    var arrayValue: [JSONValue]? { if case .array(let a) = self { return a }; return nil }
}
