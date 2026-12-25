#if DEBUG
import ByheartCore
import ByheartKit
import SwiftData
import SwiftUI

/// Sample quotes in memory, for UI tests and screenshots. Launch with `-demo` or `-demo-empty`.
enum DemoLibrary {
    static var isRequested: Bool { !Set(["-demo", "-demo-empty"]).isDisjoint(with: arguments) }
    private static var arguments: [String] { ProcessInfo.processInfo.arguments }

    @MainActor
    static func open() throws -> ModelContainer {
        let container = try ByheartStore.open(.inMemory)
        guard arguments.contains("-demo") else { return container }
        let library = Library(container.mainContext)
        for (index, draft) in quotes.reversed().enumerated() {
            try library.add(draft).dateAdded = Date(timeIntervalSinceNow: Double(index - quotes.count) * 86_400)
        }
        return container
    }

    /// All long out of copyright.
    private static let quotes = [
        QuoteDraft(text: "It is not that we have a short space of time, but that we waste much of it.", author: "Seneca", source: "On the Shortness of Life", page: "1", note: "Read this one every January.", tags: ["time", "stoicism"]),
        QuoteDraft(text: "I went to the woods because I wished to live deliberately, to front only the essential facts of life, and see if I could not learn what it had to teach, and not, when I came to die, discover that I had not lived.", author: "Henry David Thoreau", source: "Walden", page: "Chapter 2", tags: ["simplicity", "life"]),
        QuoteDraft(text: "The mind converts and changes every hindrance to its activity into an aid.", author: "Marcus Aurelius", source: "Meditations", page: "V.20", tags: ["stoicism", "work"]),
        QuoteDraft(text: "Il faut cultiver notre jardin.", author: "Voltaire", source: "Candide, ou l\u{2019}Optimisme", tags: ["work", "fran\u{00E7}ais"]),
        QuoteDraft(text: "Have nothing in your houses that you do not know to be useful, or believe to be beautiful.", author: "William Morris", source: "The Beauty of Life", tags: ["design", "simplicity"]),
        QuoteDraft(text: "There is no frigate like a book\nTo take us lands away", author: "Emily Dickinson", tags: ["reading"]),
        QuoteDraft(text: "One cannot think well, love well, sleep well, if one has not dined well.", author: "Virginia Woolf", source: "A Room of One\u{2019}s Own", tags: ["life"]),
        QuoteDraft(text: "Begin at once to live, and count each separate day as a separate life.", author: "Seneca", source: "Letters to Lucilius", tags: ["time", "stoicism", "life"]),
    ]
}
#endif
