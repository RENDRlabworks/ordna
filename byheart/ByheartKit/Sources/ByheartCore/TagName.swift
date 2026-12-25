import Foundation

public enum TagName {
    /// Trims, joins inner spaces and drops a leading `#`. Empty when nothing usable is left.
    public static func clean(_ typed: String) -> String {
        TextFold.singleLine(typed.replacingOccurrences(of: ",", with: " "))
            .trimmingPrefix(while: { $0 == "#" || $0 == " " })
            .description
    }

    /// Tags with the same key are the same tag: `Café` and `cafe` never both exist.
    public static func key(_ name: String) -> String {
        TextFold.fold(clean(name))
    }

    /// Cleans a list and drops repeats, keeping the first spelling.
    public static func unique(_ names: [String]) -> [String] {
        var seen = Set<String>()
        return names.map(clean).filter { !$0.isEmpty && seen.insert(key($0)).inserted }
    }

    /// Existing tags that fit what is being typed: names that start with it, then words that do,
    /// then anywhere inside. `names` is expected most used first and keeps that order within each group.
    public static func suggestions(for typed: String, from names: [String], excluding chosen: [String], limit: Int = 5) -> [String] {
        let wanted = key(typed)
        let taken = Set(chosen.map(key))
        let ranked: [(rank: Int, name: String)] = names.compactMap { name in
            let candidate = key(name)
            guard !taken.contains(candidate) else { return nil }
            if candidate.hasPrefix(wanted) { return (0, name) }
            if candidate.contains(" " + wanted) { return (1, name) }
            return candidate.contains(wanted) ? (2, name) : nil
        }
        return (0...2).flatMap { rank in ranked.filter { $0.rank == rank }.map(\.name) }.prefix(limit).map { $0 }
    }
}
