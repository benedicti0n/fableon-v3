import Foundation

public struct SearchResult: Codable, Sendable {
    public var title: String
    public var url: String
    public var content: String
}

public enum WebSearchError: Error, CustomStringConvertible {
    case missingKey(String)
    case http(Int, String)
    case badResponse(String)
    public var description: String {
        switch self {
        case .missingKey(let k): return "missing search key \(k)"
        case .http(let s, let b): return "search HTTP \(s): \(b.prefix(200))"
        case .badResponse(let m): return "search: \(m)"
        }
    }
}

public enum WebSearch {
    public static func tavily(_ query: String, config: ModelsConfig) async throws -> [SearchResult] {
        guard let search = config.search else { throw WebSearchError.badResponse("config.search missing") }
        guard let key = Secrets.get(search.keyID), !key.isEmpty else { throw WebSearchError.missingKey(search.keyID) }
        let url = URL(string: search.baseURL.trimmingCharacters(in: CharacterSet(charactersIn: "/")) + "/search")!
        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        let body: [String: Any] = ["api_key": key, "query": query, "max_results": 5, "include_answer": false, "include_raw_content": false]
        req.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (data, response) = try await URLSession.shared.data(for: req)
        guard let http = response as? HTTPURLResponse else { throw WebSearchError.badResponse("not HTTP") }
        guard (200..<300).contains(http.statusCode) else { throw WebSearchError.http(http.statusCode, String(data: data, encoding: .utf8) ?? "") }
        guard let obj = try JSONSerialization.jsonObject(with: data) as? [String: Any],
              let results = obj["results"] as? [[String: Any]] else { throw WebSearchError.badResponse(String(data: data, encoding: .utf8) ?? "") }
        return results.compactMap { r in
            guard let title = r["title"] as? String, let u = r["url"] as? String else { return nil }
            return SearchResult(title: title, url: u, content: (r["content"] as? String) ?? "")
        }
    }
}
