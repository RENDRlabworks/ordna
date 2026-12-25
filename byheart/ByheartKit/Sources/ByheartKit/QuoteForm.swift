import ByheartCore
import SwiftData
import SwiftUI

/// The form for adding and editing a quote, in the app and in the share sheet.
public struct QuoteForm: View {
    public enum Mode {
        case add
        case edit(Quote)
        /// Leaves out page and note to stay quick.
        case share
    }

    private enum Field { case text, author, source, page, note }

    @Environment(\.modelContext) private var context
    @FocusState private var focus: Field?
    @FocusState private var isTagging: Bool
    @State private var draft: QuoteDraft
    @State private var typedTag = ""
    @State private var choices: [TagChoice] = []
    @State private var duplicate: Quote?
    @State private var problem: String?

    private let mode: Mode
    private let original: QuoteDraft
    private let onClose: () -> Void

    public init(_ mode: Mode, prefilled: QuoteDraft = QuoteDraft(), onClose: @escaping () -> Void) {
        let start = if case .edit(let quote) = mode { quote.draft } else { prefilled }
        self.mode = mode
        self.onClose = onClose
        original = start
        _draft = State(initialValue: start)
    }

    public var body: some View {
        NavigationStack {
            ScrollViewReader { scroller in
                ScrollView {
                    fields.padding(16).id("form")
                }
                .scrollDismissesKeyboard(.interactively)
                .onChange(of: duplicate) { _, found in
                    guard found != nil else { return }
                    focus = nil
                    isTagging = false
                    reveal("form", with: scroller)
                }
                // Suggestions open under the last field, where the keyboard would cover them.
                .onChange(of: isTagging) { _, now in
                    if now { reveal("tags", with: scroller, after: .milliseconds(400)) }
                }
                .onChange(of: typedTag) { reveal("tags", with: scroller) }
            }
            .primerScreen()
            .navigationTitle(title)
            .toolbar {
                FlatToolbarItem(.cancellationAction) {
                    Button(action: onClose) { Text("Cancel").font(.geist(16)) }
                }
                FlatToolbarItem(.confirmationAction) {
                    Button { save() } label: { Text("Save").font(.geist(16, .semibold)) }
                        .disabled(!draft.isSavable)
                        .accessibilityIdentifier("save")
                }
            }
        }
        .tint(Primer.accent)
        .interactiveDismissDisabled(draft != original)
        .onAppear {
            choices = Library(context).tagChoices()
            if draft.text.isEmpty { focus = .text }
        }
        .onChange(of: draft.text) { duplicate = nil }
    }

    /// Waits a moment first, so the scroll view already knows its new size.
    private func reveal(_ id: String, with scroller: ScrollViewProxy, after delay: Duration = .milliseconds(50)) {
        Task {
            try? await Task.sleep(for: delay)
            withAnimation(.easeOut(duration: 0.15)) { scroller.scrollTo(id, anchor: .top) }
        }
    }

    private var title: String {
        if case .edit = mode { "Edit quote" } else { "Add quote" }
    }

    private var isShare: Bool {
        if case .share = mode { true } else { false }
    }

    private var fields: some View {
        VStack(alignment: .leading, spacing: 16) {
            if let problem {
                Notice(.danger, symbol: "exclamationmark.octagon") { Text(problem) }
            }
            if let duplicate {
                duplicateNotice(duplicate)
            }
            labeled("Quote") {
                input("Quote", $draft.text, .text, prompt: "What did they say?", lines: isShare ? 4...10 : 5...12)
            }
            labeled("Author") {
                input("Author", $draft.author, .author, prompt: "Optional").textInputAutocapitalization(.words)
            }
            labeled("Source") {
                input("Source", $draft.source, .source, prompt: "Book, talk or article").textInputAutocapitalization(.sentences)
            }
            if !isShare {
                labeled("Page") { input("Page", $draft.page, .page, prompt: "Optional") }
                labeled("Note") { input("Note", $draft.note, .note, prompt: "Why it matters to you", lines: 2...8) }
            }
            labeled("Tags") {
                TagField(tags: $draft.tags, typed: $typedTag, choices: choices, focus: $isTagging)
            }
            .id("tags")
        }
    }

    private func labeled(_ label: String, @ViewBuilder content: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.geist(14, .semibold)).accessibilityHidden(true)
            content()
        }
    }

    private func input(_ label: String, _ value: Binding<String>, _ field: Field, prompt: String, lines: ClosedRange<Int>? = nil) -> some View {
        Group {
            let prompt = Text(prompt).foregroundStyle(Primer.textMuted)
            if let lines {
                TextField(label, text: value, prompt: prompt, axis: .vertical).lineLimit(lines).lineSpacing(3)
            } else {
                TextField(label, text: value, prompt: prompt).submitLabel(.next).onSubmit { advance(from: field) }
            }
        }
        .focused($focus, equals: field)
        .primerField(isFocused: focus == field)
        .contentShape(Rectangle())
        .onTapGesture { focus = field }
        .accessibilityIdentifier("\(label.lowercased())-input")
    }

    private func advance(from field: Field) {
        focus = switch field {
        case .text: .author
        case .author: .source
        case .source: isShare ? nil : .page
        case .page: .note
        case .note: nil
        }
    }

    private func duplicateNotice(_ quote: Quote) -> some View {
        Notice(.attention, symbol: "exclamationmark.triangle") {
            Text("You already saved this quote").font(.geist(14, .semibold))
            Text(TextFold.singleLine(quote.text)).lineLimit(2).foregroundStyle(Primer.textMuted)
            NavigationLink {
                QuoteReader(quote).navigationTitle("Saved quote").flatBackButton()
            } label: {
                Text("View saved quote").font(.geist(14, .medium)).foregroundStyle(Primer.accent).frame(minHeight: 32)
            }
            .accessibilityIdentifier("view-duplicate")
            Button("Save anyway") { save(evenIfSaved: true) }.buttonStyle(PrimerButtonStyle())
        }
    }

    private func save(evenIfSaved: Bool = false) {
        var entry = draft
        // A tag still in the text box counts, so nobody loses one by not pressing return.
        entry.tags = TagName.unique(draft.tags + [typedTag])
        entry = entry.cleaned
        let library = Library(context)
        do {
            switch mode {
            case .edit(let quote):
                let isReworded = TextFold.duplicateKey(entry.text) != TextFold.duplicateKey(original.text)
                if isReworded, !evenIfSaved, let match = library.duplicate(of: entry.text, besides: quote) { return warn(match) }
                try library.update(quote, with: entry)
            case .add, .share:
                if !evenIfSaved, let match = library.duplicate(of: entry.text) { return warn(match) }
                try library.add(entry)
            }
            onClose()
        } catch {
            problem = "This quote could not be saved. \(error.localizedDescription)"
        }
    }

    private func warn(_ match: Quote) {
        duplicate = match
        AccessibilityNotification.Announcement("You already saved this quote").post()
    }
}
