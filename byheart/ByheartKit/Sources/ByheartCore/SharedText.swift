import Foundation

/// Turns what other apps hand to the share sheet into a draft.
public enum SharedText {
    /// Plain text. Apple Books adds the title, author and a copyright line, which become fields.
    public static func draft(from raw: String) -> QuoteDraft {
        let lines = raw.replacingOccurrences(of: "\r\n", with: "\n")
            .components(separatedBy: "\n")
            .map { $0.trimmingCharacters(in: .whitespaces) }

        guard let marker = lines.lastIndex(where: { $0.lowercased().hasPrefix("excerpt from") }) else {
            return QuoteDraft(text: unquoted(lines.filter { !isCopyright($0) }.joined(separator: "\n")))
        }

        var draft = QuoteDraft(text: unquoted(lines[..<marker].joined(separator: "\n")))
        let inline = lines[marker].dropFirst("excerpt from".count).trimmingCharacters(in: CharacterSet(charactersIn: ": "))
        let details = ([inline] + lines[(marker + 1)...]).filter { !$0.isEmpty && !isLink($0) && !isCopyright($0) }

        if let first = details.first, let credit = olderCredit(first) {
            draft.author = credit.author
            draft.source = credit.title
        } else {
            draft.source = details.first ?? ""
            draft.author = details.dropFirst().first ?? ""
        }
        return draft
    }

    /// A web page: the selected text, with the page title as source and its author when the page names one.
    public static func draft(selection: String, pageTitle: String, pageAuthor: String) -> QuoteDraft {
        var draft = QuoteDraft(text: unquoted(selection), source: TextFold.singleLine(pageTitle))
        let author = TextFold.singleLine(pageAuthor)
        if !isLink(author) { draft.author = author }
        return draft
    }

    /// Removes quotation marks only when one pair wraps the whole text.
    static func unquoted(_ raw: String) -> String {
        let text = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        for (open, close) in [("\u{201C}", "\u{201D}"), ("\u{2018}", "\u{2019}"), ("\"", "\""), ("\u{00AB}", "\u{00BB}")] as [(Character, Character)] {
            guard text.count > 2, text.first == open, text.last == close else { continue }
            let inside = text.dropFirst().dropLast()
            // `“One,” she said, “two.”` starts and ends with marks but is not one wrapped quote.
            if open == close || open == "\u{2018}" {
                guard !inside.contains(open) else { continue }
            } else {
                var depth = 1
                for character in inside where depth > 0 {
                    if character == open { depth += 1 } else if character == close { depth -= 1 }
                }
                guard depth == 1 else { continue }
            }
            return inside.trimmingCharacters(in: .whitespacesAndNewlines)
        }
        return text
    }

    /// Before iOS 15 Books wrote `Marcus Aurelius. “Meditations.” Apple Books.` on one line.
    private static func olderCredit(_ line: String) -> (author: String, title: String)? {
        guard let open = line.firstIndex(of: "\u{201C}"), let close = line.lastIndex(of: "\u{201D}"), open < close else { return nil }
        let trim = CharacterSet(charactersIn: " .")
        let author = line[..<open].trimmingCharacters(in: trim)
        let title = line[line.index(after: open)..<close].trimmingCharacters(in: trim)
        return title.isEmpty ? nil : (author, title)
    }

    private static func isLink(_ line: String) -> Bool {
        line.hasPrefix("http://") || line.hasPrefix("https://")
    }

    private static func isCopyright(_ line: String) -> Bool {
        line.lowercased().hasPrefix("this material may be protected by copyright")
    }
}
