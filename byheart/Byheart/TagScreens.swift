import ByheartCore
import ByheartKit
import SwiftData
import SwiftUI

struct TagListScreen: View {
    @Query(Library.newestFirst) private var quotes: [Quote]
    @Query private var tags: [Tag]

    var body: some View {
        let counts = Library.tagCounts(in: quotes)
        let sorted = tags.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
        ScrollView {
            if tags.isEmpty {
                VStack(spacing: 4) {
                    Text("No tags yet").font(.geist(16, .semibold))
                    Text("Add tags to a quote and they show up here.").font(.geist(14)).foregroundStyle(Primer.textMuted)
                }
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 40)
                .primerBox()
                .padding(16)
            } else {
                VStack(spacing: 0) {
                    Text(tags.count == 1 ? "1 tag" : "\(tags.count) tags")
                        .font(.geist(13, .semibold))
                        .padding(.horizontal, 16)
                        .frame(maxWidth: .infinity, minHeight: 40, alignment: .leading)
                        .background(Primer.canvasSubtle)
                    LazyVStack(spacing: 0) {
                        ForEach(sorted) { row($0, count: counts[$0.uuid, default: 0]) }
                    }
                }
                .primerBox()
                .padding(16)
            }
        }
        .primerScreen()
        .navigationTitle("Tags")
    }

    private func row(_ tag: Tag, count: Int) -> some View {
        NavigationLink(value: Route.tag(tag.uuid)) {
            HStack(spacing: 8) {
                TagPill(tag.name, hex: tag.colorHex)
                Spacer(minLength: 8)
                Text(count, format: .number).font(.geist(13)).monospacedDigit().foregroundStyle(Primer.textMuted)
                Image(systemName: "chevron.right").font(.system(size: 12, weight: .medium)).foregroundStyle(Primer.textMuted)
            }
            .padding(.horizontal, 16)
            .frame(minHeight: 44)
        }
        .buttonStyle(.row)
        .overlay(alignment: .top) { Hairline() }
        .accessibilityLabel("\(tag.name), \(count == 1 ? "1 quote" : "\(count) quotes")")
        .accessibilityIdentifier("tag-\(tag.name)")
    }
}

struct TagScreen: View {
    @Query private var matches: [Tag]
    @Query(Library.newestFirst) private var quotes: [Quote]

    init(id: UUID) {
        _matches = Query(filter: #Predicate<Tag> { $0.uuid == id })
    }

    var body: some View {
        Group {
            if let tag = matches.first {
                TagEditor(tag: tag, count: Library.tagCounts(in: quotes)[tag.uuid, default: 0])
            } else {
                Text("This tag was deleted.").foregroundStyle(Primer.textMuted).primerScreen()
            }
        }
        .navigationTitle("Edit tag")
    }
}

private struct TagEditor: View {
    let tag: Tag
    let count: Int

    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @FocusState private var isNaming: Bool
    @State private var name: String
    @State private var hex: String
    @State private var clash: Tag?
    @State private var isMerging = false
    @State private var isConfirming = false
    @State private var leave: (() throws -> Void)?
    @State private var problem: String?

    init(tag: Tag, count: Int) {
        self.tag = tag
        self.count = count
        _name = State(initialValue: tag.name)
        _hex = State(initialValue: tag.colorHex)
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                if let problem {
                    Notice(.danger, symbol: "exclamationmark.octagon") { Text(problem) }
                }
                TagPill(TagName.clean(name).isEmpty ? tag.name : TagName.clean(name), hex: hex)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 24)
                    .primerBox(fill: Primer.canvasSubtle)
                    .accessibilityHidden(true)
                nameField
                swatches
                removal
            }
            .padding(16)
        }
        .scrollDismissesKeyboard(.interactively)
        .primerScreen()
        .toolbar {
            FlatToolbarItem(.confirmationAction) {
                Button { save() } label: { Text("Save").font(.geist(16, .semibold)) }
                    .disabled(TagName.clean(name).isEmpty || (name == tag.name && hex == tag.colorHex))
                    .accessibilityIdentifier("save-tag")
            }
        }
        .sheet(isPresented: $isMerging) {
            MergeSheet(tag: tag, count: count) { target in
                close { try Library(context).merge(tag, into: target) }
            }
        }
        .sheet(isPresented: $isConfirming) {
            ConfirmSheet(
                title: "Delete \u{201C}\(tag.name)\u{201D}?",
                message: count == 0 ? "No quotes use this tag." : "\(quotes) will lose this tag. The quotes stay.",
                action: "Delete tag"
            ) {
                close { try Library(context).delete(tag) }
            }
        }
        .onDisappear { try? leave?() }
    }

    private var quotes: String { count == 1 ? "1 quote" : "\(count) quotes" }

    private var nameField: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("Name").font(.geist(14, .semibold)).accessibilityHidden(true)
            TextField("Name", text: $name)
                .focused($isNaming)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .submitLabel(.done)
                .primerField(isFocused: isNaming) { isNaming = true }
                .accessibilityIdentifier("tag-name")
                .onChange(of: name) { clash = nil }
            if let clash {
                Notice(.attention, symbol: "exclamationmark.triangle") {
                    Text("You already have a tag called \u{201C}\(clash.name)\u{201D}.")
                    Button("Merge into \u{201C}\(clash.name)\u{201D}") {
                        close { try Library(context).merge(tag, into: clash) }
                    }
                    .buttonStyle(PrimerButtonStyle())
                }
            }
        }
    }

    private var swatches: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("Colour").font(.geist(14, .semibold))
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 0), count: 8), spacing: 0) {
                ForEach(LabelPalette.swatches) { swatch in
                    let isPicked = swatch.hex == hex
                    Button { hex = swatch.hex } label: {
                        RoundedRectangle(cornerRadius: Primer.radius, style: .circular)
                            .fill(Color(RGB(hex: swatch.hex)!))
                            .frame(width: 32, height: 32)
                            .overlay {
                                RoundedRectangle(cornerRadius: Primer.radius + 3, style: .circular)
                                    .strokeBorder(isPicked ? Primer.accentFill : .clear, lineWidth: 2)
                                    .padding(-4)
                            }
                            .frame(maxWidth: .infinity, minHeight: 48)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(swatch.name)
                    .accessibilityAddTraits(isPicked ? .isSelected : [])
                }
            }
        }
    }

    private var removal: some View {
        VStack(spacing: 8) {
            Button("Merge into another tag") { isMerging = true }
                .buttonStyle(PrimerButtonStyle(fillsWidth: true))
            Button("Delete tag") { isConfirming = true }
                .buttonStyle(PrimerButtonStyle(.danger, fillsWidth: true))
        }
    }

    private func save() {
        let library = Library(context)
        if let other = library.tag(named: name), other.uuid != tag.uuid {
            clash = other
            return
        }
        do {
            try library.update(tag, name: name, colorHex: hex)
            dismiss()
        } catch {
            problem = "This tag could not be saved. \(error.localizedDescription)"
        }
    }

    /// Goes back first and removes the tag once this screen is gone, so it never flashes empty.
    private func close(then change: @escaping () throws -> Void) {
        leave = change
        dismiss()
    }
}

private struct MergeSheet: View {
    let tag: Tag
    let count: Int
    let onMerge: (Tag) -> Void

    @Environment(\.dismiss) private var dismiss
    @Query(sort: \Tag.name) private var tags: [Tag]
    @State private var target: Tag?

    var body: some View {
        let others = tags.filter { $0.uuid != tag.uuid }
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text(explanation).font(.geist(15)).foregroundStyle(Primer.textMuted)
                    if !others.isEmpty {
                        LazyVStack(spacing: 0) {
                            ForEach(others) { row($0) }
                        }
                        .overlay(alignment: .top) { Primer.canvas.frame(height: 1) }
                        .primerBox()
                    }
                }
                .padding(16)
            }
            .safeAreaInset(edge: .bottom, spacing: 0) {
                Button(target.map { "Merge into \u{201C}\($0.name)\u{201D}" } ?? "Merge") {
                    guard let target else { return }
                    dismiss()
                    onMerge(target)
                }
                .buttonStyle(PrimerButtonStyle(.primary, fillsWidth: true))
                .disabled(target == nil)
                .accessibilityIdentifier("merge")
                .padding(16)
                .background(Primer.canvas)
                .overlay(alignment: .top) { Hairline() }
            }
            .primerScreen()
            .navigationTitle("Merge tag")
            .toolbar {
                FlatToolbarItem(.cancellationAction) {
                    Button { dismiss() } label: { Text("Cancel").font(.geist(16)) }
                }
            }
        }
        .tint(Primer.accent)
    }

    private var explanation: String {
        guard tags.count > 1 else { return "There is no other tag to merge into yet." }
        let moving = switch count {
        case 0: "No quotes use \u{201C}\(tag.name)\u{201D}."
        case 1: "1 quote tagged \u{201C}\(tag.name)\u{201D} will get the tag you pick."
        default: "\(count) quotes tagged \u{201C}\(tag.name)\u{201D} will get the tag you pick."
        }
        return "\(moving) \u{201C}\(tag.name)\u{201D} is then deleted."
    }

    private func row(_ other: Tag) -> some View {
        let isPicked = target?.uuid == other.uuid
        return Button { target = other } label: {
            HStack {
                TagPill(other.name, hex: other.colorHex)
                Spacer()
                if isPicked { Image(systemName: "checkmark").foregroundStyle(Primer.accent) }
            }
            .padding(.horizontal, 16)
            .frame(minHeight: 44)
        }
        .buttonStyle(.row)
        .overlay(alignment: .top) { Hairline() }
        .accessibilityAddTraits(isPicked ? .isSelected : [])
        .accessibilityIdentifier("merge-\(other.name)")
    }
}
