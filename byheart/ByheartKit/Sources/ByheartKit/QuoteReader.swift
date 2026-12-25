import ByheartCore
import SwiftUI

/// The full quote with its details underneath.
public struct QuoteReader: View {
    let quote: Quote

    public init(_ quote: Quote) {
        self.quote = quote
    }

    public var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                Text(quote.text)
                    .font(.geist(22))
                    .lineSpacing(6)
                    .textSelection(.enabled)
                    .accessibilityIdentifier("quote-text")
                VStack(alignment: .leading, spacing: 0) {
                    detail("Author", quote.author)
                    detail("Source", quote.source)
                    detail("Page", quote.page)
                    detail("Note", quote.note)
                    if !quote.sortedTags.isEmpty {
                        row("Tags") {
                            FlowLayout {
                                ForEach(quote.sortedTags) { TagPill($0.name, hex: $0.colorHex) }
                            }
                        }
                    }
                    row("Added") { Text(quote.dateAdded, format: .dateTime.day().month(.wide).year()) }
                }
                .overlay(alignment: .top) { Hairline() }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(16)
        }
        .primerScreen()
    }

    @ViewBuilder
    private func detail(_ label: String, _ value: String) -> some View {
        if !value.isEmpty {
            row(label) { Text(value).textSelection(.enabled) }
        }
    }

    private func row(_ label: String, @ViewBuilder value: () -> some View) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 12) {
            Text(label).foregroundStyle(Primer.textMuted).frame(minWidth: 56, alignment: .leading)
            value().frame(maxWidth: .infinity, alignment: .leading)
        }
        .font(.geist(15))
        .padding(.vertical, 12)
        .overlay(alignment: .bottom) { Hairline() }
        .accessibilityElement(children: .combine)
    }
}
