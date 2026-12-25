import ByheartCore
import ByheartKit
import SwiftData
import SwiftUI
import UIKit

struct QuoteScreen: View {
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @Query private var matches: [Quote]
    @State private var isEditing = false
    @State private var isConfirming = false
    @State private var isDeleting = false
    @State private var copies = 0
    @State private var justCopied = false

    init(id: UUID) {
        _matches = Query(filter: #Predicate<Quote> { $0.uuid == id })
    }

    var body: some View {
        Group {
            if let quote = matches.first {
                QuoteReader(quote)
                    .safeAreaInset(edge: .bottom, spacing: 0) { actions(quote) }
                    .sheet(isPresented: $isEditing) {
                        QuoteForm(.edit(quote)) { isEditing = false }
                    }
                    .sheet(isPresented: $isConfirming) {
                        ConfirmSheet(title: "Delete this quote?", message: "It is removed from all your devices.", action: "Delete quote") {
                            isDeleting = true
                            dismiss()
                        }
                    }
                    // Deleting after the screen has slid away keeps it from going blank on the way out.
                    .onDisappear {
                        if isDeleting { try? Library(context).delete(quote) }
                    }
            } else {
                Text("This quote was deleted.").foregroundStyle(Primer.textMuted).primerScreen()
            }
        }
        .navigationTitle("Quote")
    }

    private func actions(_ quote: Quote) -> some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 8) { buttons(quote) }.labelStyle(ActionLabelStyle(showsTitle: true))
            HStack(spacing: 8) { buttons(quote) }.labelStyle(ActionLabelStyle(showsTitle: false))
        }
        .dynamicTypeSize(...DynamicTypeSize.accessibility1)
        .padding(.horizontal, 16)
        .padding(.vertical, 8)
        .background(Primer.canvas)
        .overlay(alignment: .top) { Hairline() }
    }

    @ViewBuilder
    private func buttons(_ quote: Quote) -> some View {
        Button {
            UIPasteboard.general.string = quote.draft.shareText
            copies += 1
            AccessibilityNotification.Announcement("Copied").post()
        } label: {
            Label(justCopied ? "Copied" : "Copy", systemImage: justCopied ? "checkmark" : "doc.on.doc")
        }
        .buttonStyle(PrimerButtonStyle(fillsWidth: true))
        .task(id: copies) {
            guard copies > 0 else { return }
            justCopied = true
            try? await Task.sleep(for: .seconds(1.5))
            if !Task.isCancelled { justCopied = false }
        }
        ShareLink(item: quote.draft.shareText) { Label("Share", systemImage: "square.and.arrow.up") }
            .buttonStyle(PrimerButtonStyle(fillsWidth: true))
        Button { isEditing = true } label: { Label("Edit", systemImage: "pencil") }
            .buttonStyle(PrimerButtonStyle(fillsWidth: true))
        Button { isConfirming = true } label: { Label("Delete", systemImage: "trash") }
            .buttonStyle(PrimerButtonStyle(.danger, fillsWidth: true))
    }
}

/// Icon over a small title, so four actions fit side by side. Large text drops the titles.
private struct ActionLabelStyle: LabelStyle {
    @ScaledMetric private var iconHeight = 18
    let showsTitle: Bool

    func makeBody(configuration: Configuration) -> some View {
        VStack(spacing: 4) {
            configuration.icon.frame(height: iconHeight)
            if showsTitle { configuration.title.font(.geist(12, .medium)).lineLimit(1) }
        }
    }
}
