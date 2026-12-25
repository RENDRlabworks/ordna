import ByheartCore
import Foundation
import SwiftData

// CloudKit needs every field optional or defaulted, optional relationships and no unique constraints.
// `uuid` is what exports and links refer to, because SwiftData's own ids differ on every device.

@Model
public final class Quote {
    public var uuid: UUID = UUID()
    public var text: String = ""
    public var author: String = ""
    public var source: String = ""
    public var page: String = ""
    public var note: String = ""
    public var dateAdded: Date = Date.now
    @Relationship(inverse: \Tag.quotes) public var tags: [Tag]? = []

    public init(uuid: UUID = UUID(), dateAdded: Date = Date.now) {
        self.uuid = uuid
        self.dateAdded = dateAdded
    }

    public var sortedTags: [Tag] {
        (tags ?? []).sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
    }

    public var draft: QuoteDraft {
        QuoteDraft(text: text, author: author, source: source, page: page, note: note, tags: sortedTags.map(\.name))
    }
}

@Model
public final class Tag {
    public var uuid: UUID = UUID()
    public var name: String = ""
    public var colorHex: String = ""
    public var quotes: [Quote]? = []

    public init(name: String, colorHex: String) {
        self.name = name
        self.colorHex = colorHex
    }
}
