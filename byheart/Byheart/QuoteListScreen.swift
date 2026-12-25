import ByheartCore
import ByheartKit
import SwiftData
import SwiftUI

/// What is typed and which tags are picked. Kept apart from the list so a keystroke only
/// redraws the views that read it.
@Observable
final class Browsing {
    var typed = ""
    var tags: Set<UUID> = []

    func clear() {
        typed = ""
        tags = []
    }
}

struct QuoteListScreen: View {
    let browsing: Browsing
    @Binding var isAdding: Bool
    let reload: () -> Void

    @Environment(\.modelContext) private var context
    @Environment(\.scenePhase) private var scenePhase
    @Query(Library.newestFirst) private var quotes: [Quote]
    @Query(sort: \Tag.name) private var tags: [Tag]

    var body: some View {
        let counts = Library.tagCounts(in: quotes)
        QuoteBrowser(
            browsing: browsing,
            entries: quotes.map(QuoteEntry.init),
            tags: tags.map { TagEntry($0, count: counts[$0.uuid, default: 0]) }.sorted { ($1.count, $0.name) < ($0.count, $1.name) },
            add: { isAdding = true }
        )
        .onChange(of: scenePhase) { _, phase in
            if phase == .active, Library(context).isBehind(showing: quotes.count) { reload() }
        }
        .onChange(of: tags.map(\.uuid), initial: true) {
            try? Library(context).mergeRepeatedTags()
        }
    }
}

struct TagEntry: Identifiable, Equatable {
    let id: UUID
    let name: String
    let hex: String
    let count: Int

    init(_ tag: Tag, count: Int = 0) {
        id = tag.uuid
        name = tag.name
        hex = tag.colorHex
        self.count = count
    }
}

/// One row's worth of a quote, read from the store once instead of on every keystroke.
struct QuoteEntry: Identifiable {
    let id: PersistentIdentifier
    let uuid: UUID
    let text: String
    let author: String
    let source: String
    let tags: [TagEntry]
    let search: SearchText

    init(_ quote: Quote) {
        id = quote.persistentModelID
        uuid = quote.uuid
        text = TextFold.singleLine(quote.text)
        author = quote.author
        source = quote.source
        tags = quote.sortedTags.map { TagEntry($0) }
        search = SearchText(text: quote.text, author: author, source: source, tags: tags.map(\.name))
    }
}

private struct QuoteBrowser: View {
    @Bindable var browsing: Browsing
    let entries: [QuoteEntry]
    let tags: [TagEntry]
    let add: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let query = SearchQuery(browsing.typed)
        // A picked tag may since have been deleted or merged away.
        let picked = browsing.tags.intersection(tags.map(\.id))
        let results = entries.filter { entry in
            picked.isSubset(of: entry.tags.map(\.id)) && query.matches(entry.search)
        }

        VStack(spacing: 0) {
            if !entries.isEmpty {
                SearchBox(typed: $browsing.typed)
                    .padding(.horizontal, 16)
                    .padding(.top, 12)
                    .padding(.bottom, tags.isEmpty ? 12 : 4)
                if !tags.isEmpty { chips(picked) }
                Hairline()
            }
            ScrollView {
                Group {
                    if entries.isEmpty {
                        welcome
                    } else {
                        VStack(spacing: 0) {
                            header(showing: results.count, isFiltered: !query.isEmpty || !picked.isEmpty)
                            if results.isEmpty {
                                noMatches.transition(fadeIn)
                            } else {
                                LazyVStack(spacing: 0) {
                                    ForEach(results) { QuoteRow(entry: $0, query: query).geometryGroup().transition(fadeIn) }
                                }
                            }
                        }
                        .primerBox()
                    }
                }
                .padding(16)
                .animation(reduceMotion ? nil : .easeOut(duration: 0.15), value: results.map(\.id))
            }
            .scrollDismissesKeyboard(.immediately)
        }
    }

    /// Rows that no longer match go at once, so text never fades out underneath other text.
    private var fadeIn: AnyTransition { .asymmetric(insertion: .opacity, removal: .identity) }

    private func chips(_ picked: Set<UUID>) -> some View {
        ScrollView(.horizontal) {
            HStack(spacing: 6) {
                ForEach(tags) { tag in
                    let isPicked = picked.contains(tag.id)
                    Button {
                        browsing.tags = picked.symmetricDifference([tag.id])
                    } label: {
                        TagChip(tag: tag, isPicked: isPicked)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("\(tag.name), \(tag.count)")
                    .accessibilityHint("Filters the list")
                    .accessibilityAddTraits(isPicked ? .isSelected : [])
                    .accessibilityIdentifier("chip-\(tag.name)")
                }
            }
            .padding(.horizontal, 16)
        }
        .scrollIndicators(.hidden)
        .padding(.bottom, 4)
    }

    private func header(showing count: Int, isFiltered: Bool) -> some View {
        HStack {
            Text(isFiltered ? "\(count) of \(entries.count) quotes" : entries.count == 1 ? "1 quote" : "\(entries.count) quotes")
                .font(.geist(13, .semibold))
                .monospacedDigit()
                .accessibilityIdentifier("count")
            Spacer()
            if isFiltered {
                Button { browsing.clear() } label: {
                    Text("Clear").font(.geist(13, .medium)).foregroundStyle(Primer.accent).padding(.horizontal, 16).frame(minHeight: 40).contentShape(Rectangle())
                }
                .padding(.trailing, -16)
            }
        }
        .padding(.horizontal, 16)
        .frame(minHeight: 40)
        .background(Primer.canvasSubtle)
    }

    private var noMatches: some View {
        VStack(spacing: 4) {
            Text("No quotes match").font(.geist(16, .semibold))
            Text("Try fewer words or clear the tags.").font(.geist(14)).foregroundStyle(Primer.textMuted)
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
        .padding(.horizontal, 16)
        .padding(.vertical, 40)
        .overlay(alignment: .top) { Hairline() }
    }

    private var welcome: some View {
        VStack(spacing: 8) {
            Text("Save your first quote").font(.geist(20, .semibold))
            Text("Type one in, or select text in Safari or Books, tap Share and pick Byheart.")
                .font(.geist(15))
                .lineSpacing(3)
                .foregroundStyle(Primer.textMuted)
            Button("Add quote", action: add).buttonStyle(PrimerButtonStyle(.primary)).padding(.top, 8)
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
        .padding(.horizontal, 24)
        .padding(.vertical, 40)
        .primerBox()
    }
}

private struct SearchBox: View {
    @Binding var typed: String
    @FocusState private var isFocused: Bool

    var body: some View {
        HStack(spacing: 8) {
            Image(systemName: "magnifyingglass").foregroundStyle(Primer.textMuted).accessibilityHidden(true).allowsHitTesting(false)
            TextField("Search quotes", text: $typed, prompt: Text("Search words, authors, sources, tags").foregroundStyle(Primer.textMuted))
                .focused($isFocused)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .submitLabel(.search)
                .accessibilityIdentifier("search-input")
            if !typed.isEmpty {
                Button { typed = "" } label: {
                    Image(systemName: "xmark.circle.fill").foregroundStyle(Primer.textMuted).frame(width: 44, height: 44).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .padding(-12)
                .accessibilityLabel("Clear search")
            }
        }
        .font(.geist(15))
        .primerField(isFocused: isFocused) { isFocused = true }
    }
}

/// Outlined with a colour dot until picked, then filled like the label itself.
private struct TagChip: View {
    @Environment(\.colorScheme) private var scheme
    let tag: TagEntry
    let isPicked: Bool

    var body: some View {
        let color = RGB(hex: tag.hex) ?? RGB(hex: "cfd3d7")!
        let style = LabelColors(color, dark: scheme == .dark)
        HStack(spacing: 6) {
            if !isPicked { Circle().fill(Color(color)).frame(width: 8, height: 8) }
            Text(tag.name).lineLimit(1)
            if isPicked { Image(systemName: "xmark").imageScale(.small) }
        }
        .font(.geist(13, .medium))
        .foregroundStyle(isPicked ? Color(style.foreground) : Primer.text)
        .padding(.horizontal, 10)
        .padding(.vertical, 5)
        .background(isPicked ? Color(style.background).opacity(style.backgroundOpacity) : .clear, in: Capsule())
        .overlay {
            Capsule().strokeBorder(isPicked ? Color(style.border).opacity(style.borderOpacity) : Primer.border, lineWidth: 1)
        }
        .frame(minHeight: 44)
        .contentShape(Rectangle())
    }
}

private struct QuoteRow: View {
    @Environment(\.dynamicTypeSize) private var typeSize
    let entry: QuoteEntry
    let query: SearchQuery

    var body: some View {
        NavigationLink(value: Route.quote(entry.uuid)) {
            VStack(alignment: .leading, spacing: 6) {
                Text(query.highlighted(query.excerpt(of: entry.text, visible: typeSize.isAccessibilitySize ? 24 : 70)))
                    .font(.geist(15))
                    .lineSpacing(3)
                    .lineLimit(3)
                if !entry.author.isEmpty || !entry.source.isEmpty {
                    Text(credit).font(.geist(13)).foregroundStyle(Primer.textMuted).lineLimit(2)
                }
                if !entry.tags.isEmpty {
                    FlowLayout {
                        ForEach(entry.tags) { TagPill($0.name, hex: $0.hex, query: query) }
                    }
                    .padding(.top, 2)
                }
            }
            .multilineTextAlignment(.leading)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
        }
        .buttonStyle(.row)
        .overlay(alignment: .top) { Hairline() }
        .accessibilityIdentifier("quote-row")
    }

    private var credit: AttributedString {
        let parts = [entry.author, entry.source].filter { !$0.isEmpty }.map { query.highlighted($0, ink: Primer.text) }
        return parts.dropFirst().reduce(parts[0]) { $0 + AttributedString(" \u{00B7} ") + $1 }
    }
}
