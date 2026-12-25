import ByheartCore
import Foundation
import SwiftData

/// Every change to the library goes through here, from the app and the share extension alike.
///
/// Tag membership is always read from `Quote.tags`. The other side, `Tag.quotes`, can be out of
/// date for a while after the share extension saves from its own process.
@MainActor
public struct Library {
    let context: ModelContext

    public init(_ context: ModelContext) {
        self.context = context
    }

    // MARK: Reading

    public static var newestFirst: FetchDescriptor<Quote> {
        var descriptor = FetchDescriptor<Quote>(sortBy: [SortDescriptor(\.dateAdded, order: .reverse)])
        descriptor.relationshipKeyPathsForPrefetching = [\.tags]
        return descriptor
    }

    public static func tagCounts(in quotes: [Quote]) -> [UUID: Int] {
        quotes.reduce(into: [:]) { counts, quote in
            for tag in quote.tags ?? [] { counts[tag.uuid, default: 0] += 1 }
        }
    }

    /// Existing tags for autocomplete, most used first.
    public func tagChoices() -> [TagChoice] {
        let counts = Self.tagCounts(in: (try? context.fetch(Self.newestFirst)) ?? [])
        return ((try? tags()) ?? []).map { TagChoice(name: $0.name, hex: $0.colorHex, count: counts[$0.uuid, default: 0]) }
            .sorted { ($1.count, $0.name) < ($0.count, $1.name) }
    }

    /// A saved quote with the same words, ignoring case, accents, punctuation and spacing.
    public func duplicate(of text: String, besides quote: Quote? = nil) -> Quote? {
        let key = TextFold.duplicateKey(text)
        return try? context.fetch(Self.newestFirst).first {
            $0.uuid != quote?.uuid && TextFold.duplicateKey($0.text) == key
        }
    }

    public func tag(named name: String) -> Tag? {
        let key = TagName.key(name)
        return try? tags().first { TagName.key($0.name) == key }
    }

    /// True when another process, meaning the share extension, saved quotes this context has not loaded.
    public func isBehind(showing count: Int) -> Bool {
        let stored = try? ModelContext(context.container).fetchCount(FetchDescriptor<Quote>())
        return stored != nil && stored != count
    }

    private func tags() throws -> [Tag] {
        try context.fetch(FetchDescriptor<Tag>())
    }

    // MARK: Quotes

    @discardableResult
    public func add(_ draft: QuoteDraft) throws -> Quote {
        try saving {
            let quote = Quote()
            context.insert(quote)
            var shelf = TagShelf(try tags(), context)
            apply(draft.cleaned, to: quote, using: &shelf)
            return quote
        }
    }

    public func update(_ quote: Quote, with draft: QuoteDraft) throws {
        try saving {
            var shelf = TagShelf(try tags(), context)
            apply(draft.cleaned, to: quote, using: &shelf)
        }
    }

    public func delete(_ quote: Quote) throws {
        try saving { context.delete(quote) }
    }

    private func apply(_ draft: QuoteDraft, to quote: Quote, using shelf: inout TagShelf) {
        quote.text = draft.text
        quote.author = draft.author
        quote.source = draft.source
        quote.page = draft.page
        quote.note = draft.note
        quote.tags = draft.tags.map { shelf.tag(named: $0) }
    }

    // MARK: Tags

    public func update(_ tag: Tag, name: String, colorHex: String) throws {
        try saving {
            tag.name = TagName.clean(name)
            tag.colorHex = colorHex
        }
    }

    public func delete(_ tag: Tag) throws {
        try saving {
            for quote in try context.fetch(Self.newestFirst) where quote.has(tag) {
                quote.tags?.removeAll { $0.uuid == tag.uuid }
            }
            context.delete(tag)
        }
    }

    public func merge(_ tag: Tag, into target: Tag) throws {
        guard tag.uuid != target.uuid else { return }
        try saving { try move(from: tag, to: target) }
    }

    private func move(from tag: Tag, to target: Tag) throws {
        for quote in try context.fetch(Self.newestFirst) where quote.has(tag) {
            quote.tags?.removeAll { $0.uuid == tag.uuid }
            if !quote.has(target) { quote.tags?.append(target) }
        }
        context.delete(tag)
    }

    /// Two phones can each create the same tag before they sync. Without unique constraints both
    /// copies arrive, so they are folded together here. Every device keeps the lowest id, which
    /// means they agree on the survivor without talking to each other.
    public func mergeRepeatedTags() throws {
        let repeated = Dictionary(grouping: try tags()) { TagName.key($0.name) }.values.filter { $0.count > 1 }
        guard !repeated.isEmpty else { return }
        try saving {
            for group in repeated {
                let ordered = group.sorted { $0.uuid.uuidString < $1.uuid.uuidString }
                for extra in ordered.dropFirst() { try move(from: extra, to: ordered[0]) }
            }
        }
    }

    // MARK: Export and import

    public func backup() throws -> Backup {
        Backup(
            tags: try tags().map { Backup.Tag(name: $0.name, color: $0.colorHex) },
            quotes: try context.fetch(Self.newestFirst).map { quote in
                Backup.Quote(
                    id: quote.uuid, text: quote.text, author: quote.author, source: quote.source, page: quote.page,
                    note: quote.note, tags: quote.sortedTags.map(\.name), dateAdded: quote.dateAdded
                )
            }
        )
    }

    public struct ImportResult: Equatable, Sendable {
        public let added: Int
        public let alreadySaved: Int
    }

    /// Adds what is missing and never changes or removes what is already saved.
    public func restore(_ backup: Backup) throws -> ImportResult {
        try saving {
            let saved = try context.fetch(Self.newestFirst)
            let plan = backup.newQuotes(
                existingIDs: Set(saved.map(\.uuid)),
                existingKeys: Set(saved.map { TextFold.duplicateKey($0.text) })
            )
            var shelf = TagShelf(try tags(), context)
            for tag in backup.tags where !TagName.clean(tag.name).isEmpty {
                _ = shelf.tag(named: tag.name, colorHex: tag.color)
            }
            for item in plan.added {
                let quote = Quote(uuid: item.id, dateAdded: item.dateAdded)
                context.insert(quote)
                let draft = QuoteDraft(text: item.text, author: item.author, source: item.source, page: item.page, note: item.note, tags: item.tags)
                apply(draft.cleaned, to: quote, using: &shelf)
            }
            return ImportResult(added: plan.added.count, alreadySaved: plan.alreadySaved)
        }
    }

    /// Writes to disk straight away, or puts everything back when that fails.
    private func saving<Result>(_ change: () throws -> Result) throws -> Result {
        do {
            let result = try change()
            try context.save()
            return result
        } catch {
            context.rollback()
            throw error
        }
    }
}

public struct TagChoice: Equatable, Sendable {
    public let name: String
    public let hex: String
    public let count: Int
}

private extension Quote {
    func has(_ tag: Tag) -> Bool {
        tags?.contains { $0.uuid == tag.uuid } ?? false
    }
}

/// Finds tags by name and creates the missing ones, each with the least used colour.
@MainActor
private struct TagShelf {
    private var byKey: [String: Tag]
    private var colors: [String]
    private let context: ModelContext

    init(_ tags: [Tag], _ context: ModelContext) {
        byKey = Dictionary(tags.map { (TagName.key($0.name), $0) }, uniquingKeysWith: { first, _ in first })
        colors = tags.map(\.colorHex)
        self.context = context
    }

    mutating func tag(named name: String, colorHex: String? = nil) -> Tag {
        let key = TagName.key(name)
        if let tag = byKey[key] { return tag }
        let given = colorHex.flatMap { RGB(hex: $0) == nil ? nil : $0.replacingOccurrences(of: "#", with: "").lowercased() }
        let tag = Tag(name: TagName.clean(name), colorHex: given ?? LabelPalette.pick(avoiding: colors))
        context.insert(tag)
        byKey[key] = tag
        colors.append(tag.colorHex)
        return tag
    }
}
