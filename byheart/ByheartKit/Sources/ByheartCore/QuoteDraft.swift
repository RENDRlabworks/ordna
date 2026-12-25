import Foundation

/// The contents of a quote while it is being written, shared or copied.
public struct QuoteDraft: Equatable, Sendable {
    public var text: String
    public var author: String
    public var source: String
    public var page: String
    public var note: String
    public var tags: [String]

    public init(text: String = "", author: String = "", source: String = "", page: String = "", note: String = "", tags: [String] = []) {
        self.text = text
        self.author = author
        self.source = source
        self.page = page
        self.note = note
        self.tags = tags
    }

    public var isSavable: Bool { !cleaned.text.isEmpty }

    /// Ready to store: outer space trimmed, single line fields kept on one line, tags deduplicated.
    public var cleaned: QuoteDraft {
        QuoteDraft(
            text: text.trimmingCharacters(in: .whitespacesAndNewlines),
            author: TextFold.singleLine(author),
            source: TextFold.singleLine(source),
            page: TextFold.singleLine(page),
            note: note.trimmingCharacters(in: .whitespacesAndNewlines),
            tags: TagName.unique(tags)
        )
    }

    /// `12` reads as `p. 12`. Anything else, such as `Chapter 3`, is left alone.
    public static func pageLabel(_ page: String) -> String {
        page.first?.isNumber == true ? "p. \(page)" : page
    }

    /// Plain text for the clipboard and the share sheet.
    public var shareText: String {
        let credit = [author, source, Self.pageLabel(page)].filter { !$0.isEmpty }.joined(separator: ", ")
        let quoted = "\u{201C}\(text)\u{201D}"
        return credit.isEmpty ? quoted : "\(quoted)\n\(credit)"
    }
}
