import Foundation

public extension Backup {
    /// A readable copy of the library. Not meant to be imported back, JSON does that.
    func markdown() -> String {
        let count = quotes.count == 1 ? "1 quote" : "\(quotes.count) quotes"
        let blocks = ["# Byheart\n\n\(count), exported \(Self.day(exportedAt))"] + quotes.map(Self.markdown)
        return blocks.joined(separator: "\n\n---\n\n") + "\n"
    }

    private static func markdown(_ quote: Quote) -> String {
        var parts = [
            quote.text.components(separatedBy: .newlines)
                .map { $0.isEmpty ? ">" : "> " + escaped($0) }
                .joined(separator: "\n"),
        ]
        let credit = [
            escaped(quote.author),
            quote.source.isEmpty ? "" : "*\(escaped(quote.source))*",
            escaped(QuoteDraft.pageLabel(quote.page)),
        ].filter { !$0.isEmpty }
        if !credit.isEmpty { parts.append(credit.joined(separator: ", ")) }
        if !quote.note.isEmpty {
            parts.append("Note: " + quote.note.components(separatedBy: .newlines).map(escaped).joined(separator: "\n"))
        }
        if !quote.tags.isEmpty { parts.append("Tags: " + quote.tags.map(escaped).joined(separator: ", ")) }
        parts.append("Added \(day(quote.dateAdded))")
        return parts.joined(separator: "\n\n")
    }

    /// Keeps quoted words from turning into Markdown formatting.
    static func escaped(_ line: String) -> String {
        var result = ""
        for character in line {
            if "\\`*_[]<>".contains(character) { result.append("\\") }
            result.append(character)
        }
        if let first = result.first, "#+-=~".contains(first) { return "\\" + result }
        let digits = result.prefix(while: \.isNumber)
        if !digits.isEmpty, let mark = result.dropFirst(digits.count).first, mark == "." || mark == ")" {
            return digits + "\\" + result.dropFirst(digits.count)
        }
        return result
    }

    private static func day(_ date: Date) -> String {
        date.formatted(Date.ISO8601FormatStyle(timeZone: .current).year().month().day())
    }
}
