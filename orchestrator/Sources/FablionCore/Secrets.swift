import Foundation
import Security

/// Provider API keys: macOS Keychain generic passwords (service "fablion", account = provider id),
/// with a FABLION_<ID>_KEY environment fallback. Values are never printed or logged.
public enum Secrets {
    public static let service = "fablion"

    public static func account(_ id: String) -> String { id.lowercased() }

    public static func envName(_ id: String) -> String {
        "FABLION_" + id.uppercased().replacingOccurrences(of: "-", with: "_") + "_KEY"
    }

    public static func get(_ id: String) -> String? {
        if let v = ProcessInfo.processInfo.environment[envName(id)], !v.isEmpty { return v }
        let query: [CFString: Any] = [
            kSecClass: kSecClassGenericPassword,
            kSecAttrService: service,
            kSecAttrAccount: account(id),
            kSecReturnData: true,
            kSecMatchLimit: kSecMatchLimitOne,
        ]
        var item: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &item)
        guard status == errSecSuccess, let data = item as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    @discardableResult
    public static func set(_ id: String, _ value: String) throws -> Bool {
        let data = Data(value.utf8)
        let query: [CFString: Any] = [
            kSecClass: kSecClassGenericPassword,
            kSecAttrService: service,
            kSecAttrAccount: account(id),
        ]
        let attrs: [CFString: Any] = [kSecValueData: data]
        let status = SecItemUpdate(query as CFDictionary, attrs as CFDictionary)
        if status == errSecSuccess { return true }
        guard status == errSecItemNotFound else { throw SecretsError.status(status) }
        var add = query
        add[kSecValueData] = data
        let added = SecItemAdd(add as CFDictionary, nil)
        guard added == errSecSuccess else { throw SecretsError.status(added) }
        return true
    }

    @discardableResult
    public static func delete(_ id: String) throws -> Bool {
        let query: [CFString: Any] = [
            kSecClass: kSecClassGenericPassword,
            kSecAttrService: service,
            kSecAttrAccount: account(id),
        ]
        let status = SecItemDelete(query as CFDictionary)
        if status == errSecSuccess { return true }
        if status == errSecItemNotFound { return false }
        throw SecretsError.status(status)
    }

    /// Keychain account ids plus environment-provided ids. Names only, never values.
    public static func ids() -> [String] {
        var out = Set<String>()
        let query: [CFString: Any] = [
            kSecClass: kSecClassGenericPassword,
            kSecAttrService: service,
            kSecReturnAttributes: true,
            kSecMatchLimit: kSecMatchLimitAll,
        ]
        var items: CFTypeRef?
        if SecItemCopyMatching(query as CFDictionary, &items) == errSecSuccess, let list = items as? [[CFString: Any]] {
            for item in list { if let a = item[kSecAttrAccount] as? String { out.insert(a) } }
        }
        for (k, _) in ProcessInfo.processInfo.environment where k.hasPrefix("FABLION_") && k.hasSuffix("_KEY") {
            let id = k.dropFirst("FABLION_".count).dropLast("_KEY".count).lowercased().replacingOccurrences(of: "_", with: "-")
            if !id.isEmpty { out.insert(id) }
        }
        return out.sorted()
    }
}

public enum SecretsError: Error, CustomStringConvertible {
    case status(OSStatus)
    public var description: String {
        switch self { case .status(let s): return "keychain error \(s)" }
    }
}
