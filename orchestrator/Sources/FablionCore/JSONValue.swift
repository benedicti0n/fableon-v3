import Foundation

/// A JSON value with deterministic canonical encoding (sorted object keys, no whitespace).
public enum JSONValue: Codable, Equatable, Sendable {
    case null
    case bool(Bool)
    case int(Int)
    case double(Double)
    case string(String)
    case array([JSONValue])
    case object([String: JSONValue])

    public init(from decoder: Decoder) throws {
        let c = try decoder.singleValueContainer()
        if c.decodeNil() { self = .null }
        else if let b = try? c.decode(Bool.self) { self = .bool(b) }
        else if let i = try? c.decode(Int.self) { self = .int(i) }
        else if let d = try? c.decode(Double.self) { self = .double(d) }
        else if let s = try? c.decode(String.self) { self = .string(s) }
        else if let a = try? c.decode([JSONValue].self) { self = .array(a) }
        else if let o = try? c.decode([String: JSONValue].self) { self = .object(o) }
        else { throw DecodingError.dataCorruptedError(in: c, debugDescription: "Unsupported JSON value") }
    }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.singleValueContainer()
        switch self {
        case .null: try c.encodeNil()
        case .bool(let b): try c.encode(b)
        case .int(let i): try c.encode(i)
        case .double(let d): try c.encode(d)
        case .string(let s): try c.encode(s)
        case .array(let a): try c.encode(a)
        case .object(let o): try c.encode(o)
        }
    }

    public var stringValueForStatus: String? { if case .string(let s) = self { return s }; return nil }
    public var intValueForStatus: Int? { if case .int(let i) = self { return i }; return nil }
    public var boolValueForStatus: Bool? { if case .bool(let b) = self { return b }; return nil }
    public var doubleValueForStatus: Double? { if case .double(let d) = self { return d }; if case .int(let i) = self { return Double(i) }; return nil }

    public var objectValue: [String: JSONValue]? {
        if case .object(let o) = self { return o }
        return nil
    }

    /// Canonical form: keys sorted, no insignificant whitespace, integral doubles as integers.
    public func canonicalString() -> String {
        switch self {
        case .null: return "null"
        case .bool(let b): return b ? "true" : "false"
        case .int(let i): return String(i)
        case .double(let d):
            if d.isFinite && d == d.rounded() && abs(d) < 1e15 { return String(Int(d)) }
            return String(d)
        case .string(let s):
            let data = try! JSONEncoder().encode(s)
            return String(data: data, encoding: .utf8)!
        case .array(let a):
            return "[" + a.map { $0.canonicalString() }.joined(separator: ",") + "]"
        case .object(let o):
            let keys = o.keys.sorted()
            return "{" + keys.map { key in
                let k = try! JSONEncoder().encode(key)
                let ks = String(data: k, encoding: .utf8)!
                return ks + ":" + o[key]!.canonicalString()
            }.joined(separator: ",") + "}"
        }
    }

    public static func from(_ value: Any) -> JSONValue {
        switch value {
        case is NSNull: return .null
        case let b as Bool: return .bool(b)
        case let i as Int: return .int(i)
        case let d as Double: return .double(d)
        case let s as String: return .string(s)
        case let a as [Any]: return .array(a.map { JSONValue.from($0) })
        case let o as [String: Any]: return .object(o.mapValues { JSONValue.from($0) })
        default: return .string(String(describing: value))
        }
    }
}
