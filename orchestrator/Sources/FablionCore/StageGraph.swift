import Foundation

public struct StageSelection: Sendable {
    public var from: String?
    public var to: String?
    public var only: String?
    public var force: Set<String>
    public var noDoctor: Bool

    public init(from: String? = nil, to: String? = nil, only: String? = nil, force: Set<String> = [], noDoctor: Bool = false) {
        self.from = from
        self.to = to
        self.only = only
        self.force = force
        self.noDoctor = noDoctor
    }
}

public enum StageGraphError: Error, CustomStringConvertible {
    case unknownStage(String)
    case duplicateStage(String)
    case cycle(String)

    public var description: String {
        switch self {
        case .unknownStage(let id): return "unknown stage: \(id)"
        case .duplicateStage(let id): return "duplicate stage id: \(id)"
        case .cycle(let id): return "dependency cycle at \(id)"
        }
    }
}

public struct StageGraph: Sendable {
    public let ordered: [Stage]
    private let byId: [String: Stage]

    public init(_ stages: [Stage]) throws {
        var map: [String: Stage] = [:]
        for s in stages {
            if map[s.id] != nil { throw StageGraphError.duplicateStage(s.id) }
            map[s.id] = s
        }
        var done = Set<String>()
        var visiting = Set<String>()
        var out: [Stage] = []

        func visit(_ id: String) throws {
            if done.contains(id) { return }
            if visiting.contains(id) { throw StageGraphError.cycle(id) }
            guard let stage = map[id] else { throw StageGraphError.unknownStage(id) }
            visiting.insert(id)
            for dep in stage.dependencies { try visit(dep) }
            visiting.remove(id)
            done.insert(id)
            out.append(stage)
        }

        for s in stages { try visit(s.id) }
        self.ordered = out
        self.byId = map
    }

    public func stage(_ id: String) -> Stage? { byId[id] }

    public func selection(from: String?, to: String?, only: String?, force: Set<String>, noDoctor: Bool) throws -> [Stage] {
        for id in force where byId[id] == nil { throw StageGraphError.unknownStage(id) }
        var base: [Stage]
        if let only {
            guard let s = byId[only] else { throw StageGraphError.unknownStage(only) }
            base = [s]
        } else {
            let ids = ordered.map(\.id)
            guard let start = from == nil ? 0 : ids.firstIndex(of: from!) else { throw StageGraphError.unknownStage(from ?? "") }
            guard let end = to == nil ? ids.count - 1 : ids.firstIndex(of: to!) else { throw StageGraphError.unknownStage(to ?? "") }
            if start > end { return [] }
            base = Array(ordered[start...end])
        }
        if noDoctor { base.removeAll { $0.id == "S0" } }
        return base
    }

    public func select(_ sel: StageSelection) throws -> [Stage] {
        try selection(from: sel.from, to: sel.to, only: sel.only, force: sel.force, noDoctor: sel.noDoctor)
    }
}
