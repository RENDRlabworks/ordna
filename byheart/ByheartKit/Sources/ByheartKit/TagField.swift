import ByheartCore
import SwiftUI

/// Tags as removable pills with a text box after them and matching existing tags underneath.
struct TagField: View {
    @Binding var tags: [String]
    @Binding var typed: String
    let choices: [TagChoice]
    /// Owned by the form, which scrolls the suggestions into view and closes the keyboard.
    let focus: FocusState<Bool>.Binding

    private var isFocused: Bool { focus.wrappedValue }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            FlowLayout(spacing: 6) {
                ForEach(tags, id: \.self) { name in
                    Button { tags.removeAll { $0 == name } } label: {
                        TagPill(name, hex: color(of: name), isRemovable: true).padding(.vertical, 2).contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Remove tag \(name)")
                }
                TextField("Tags", text: Binding(get: { typed }, set: { accept($0) }), prompt: Text(tags.isEmpty ? "Add tags" : "Add another").foregroundStyle(Primer.textMuted))
                    .focused(focus)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .submitLabel(.done)
                    .frame(minWidth: 120)
                    .onSubmit {
                        guard !typed.isEmpty else { return }
                        commit(typed)
                        focus.wrappedValue = true
                    }
                    .accessibilityIdentifier("tag-input")
            }
            .primerField(isFocused: isFocused) { focus.wrappedValue = true }

            suggestions
        }
    }

    @ViewBuilder
    private var suggestions: some View {
        let isBlank = TagName.clean(typed).isEmpty
        let names = TagName.suggestions(for: typed, from: choices.map(\.name), excluding: tags, limit: isBlank ? 8 : 5)
        if isBlank {
            if isFocused, !names.isEmpty {
                FlowLayout(spacing: 6) {
                    ForEach(names, id: \.self) { name in
                        Button { commit(name) } label: {
                            TagPill(name, hex: color(of: name)).padding(.vertical, 4).contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("Add tag \(name)")
                    }
                }
            }
        } else {
            VStack(spacing: 0) {
                ForEach(names, id: \.self) { name in
                    suggestion(adding: name) { TagPill(name, hex: color(of: name), query: SearchQuery(typed)) }
                }
                if !isTaken(typed) {
                    suggestion(adding: typed) {
                        Text("Create tag").foregroundStyle(Primer.textMuted)
                        TagPill(TagName.clean(typed), hex: color(of: typed))
                    }
                }
            }
            .overlay(alignment: .top) { Primer.canvas.frame(height: 1) }
            .primerBox()
        }
    }

    private func suggestion(adding name: String, @ViewBuilder label: () -> some View) -> some View {
        Button { commit(name) } label: {
            HStack(spacing: 8) { label() }
                .font(.geist(14))
                .padding(.horizontal, 12)
                .frame(minHeight: 44)
        }
        .buttonStyle(.row)
        .overlay(alignment: .top) { Hairline() }
        .accessibilityIdentifier("suggest-\(name)")
    }

    /// A comma finishes a tag. This happens as the text arrives, so letters typed right after it are kept.
    private func accept(_ text: String) {
        let (finished, rest) = TagName.split(text)
        add(finished)
        typed = rest
    }

    private func commit(_ name: String) {
        add([name])
        typed = ""
    }

    private func add(_ names: [String]) {
        guard !names.isEmpty else { return }
        tags = TagName.unique(tags + names.map { name in
            choices.first { TagName.key($0.name) == TagName.key(name) }?.name ?? name
        })
    }

    private func isTaken(_ name: String) -> Bool {
        (choices.map(\.name) + tags).contains { TagName.key($0) == TagName.key(name) }
    }

    /// New tags already show the colour they will be given on save.
    private func color(of name: String) -> String {
        var used = choices.map(\.hex)
        for candidate in tags + [name] {
            if let known = choices.first(where: { TagName.key($0.name) == TagName.key(candidate) }) {
                if TagName.key(candidate) == TagName.key(name) { return known.hex }
                continue
            }
            let pick = LabelPalette.pick(avoiding: used)
            if TagName.key(candidate) == TagName.key(name) { return pick }
            used.append(pick)
        }
        return LabelPalette.pick(avoiding: used)
    }
}
