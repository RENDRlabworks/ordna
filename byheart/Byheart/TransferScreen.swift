import ByheartCore
import ByheartKit
import SwiftData
import SwiftUI

struct TransferScreen: View {
    private struct Files {
        let json: URL
        let markdown: URL
    }

    private enum Outcome {
        case success(String)
        case failure(String)
    }

    @Environment(\.modelContext) private var context
    @Query private var quotes: [Quote]
    @State private var files: Files?
    @State private var isPicking = false
    @State private var outcome: Outcome?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                switch outcome {
                case .success(let message): Notice(.plain, symbol: "checkmark.circle") { Text(message) }
                case .failure(let message): Notice(.danger, symbol: "exclamationmark.octagon") { Text(message) }
                case nil: EmptyView()
                }
                section("Export", quotes.isEmpty ? "There are no quotes to export yet." : "JSON holds everything and can be imported again. Markdown is for reading elsewhere.") {
                    export("Export JSON", files?.json)
                    export("Export Markdown", files?.markdown)
                }
                section("Import", "Pick a Byheart JSON file. Quotes you already have are skipped, and nothing is changed or removed.") {
                    Button("Import JSON") { isPicking = true }
                        .buttonStyle(PrimerButtonStyle(fillsWidth: true))
                }
            }
            .padding(16)
        }
        .primerScreen()
        .navigationTitle("Export and import")
        .task(id: quotes.count) { writeFiles() }
        .fileImporter(isPresented: $isPicking, allowedContentTypes: [.json]) { result in
            outcome = read(result)
            if let outcome { announce(outcome) }
        }
    }

    private func section(_ title: String, _ explanation: String, @ViewBuilder content: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title).font(.geist(16, .semibold)).accessibilityAddTraits(.isHeader)
            Text(explanation).font(.geist(14)).lineSpacing(2).foregroundStyle(Primer.textMuted).padding(.bottom, 4)
            content()
        }
    }

    @ViewBuilder
    private func export(_ title: String, _ file: URL?) -> some View {
        if let file {
            ShareLink(item: file) { Text(title) }.buttonStyle(PrimerButtonStyle(fillsWidth: true))
        } else {
            Button(title) {}.buttonStyle(PrimerButtonStyle(fillsWidth: true)).disabled(true)
        }
    }

    private func writeFiles() {
        guard !quotes.isEmpty else { return files = nil }
        do {
            let backup = try Library(context).backup()
            let folder = URL.temporaryDirectory.appending(path: "Export", directoryHint: .isDirectory)
            try? FileManager.default.removeItem(at: folder)
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            let name = "Byheart \(Date.now.formatted(Date.ISO8601FormatStyle(timeZone: .current).year().month().day()))"
            let new = Files(json: folder.appending(path: "\(name).json"), markdown: folder.appending(path: "\(name).md"))
            try backup.json().write(to: new.json)
            try Data(backup.markdown().utf8).write(to: new.markdown)
            files = new
        } catch {
            files = nil
            outcome = .failure("The export could not be written. \(error.localizedDescription)")
        }
    }

    private func read(_ picked: Result<URL, Error>) -> Outcome {
        do {
            let url = try picked.get()
            let isScoped = url.startAccessingSecurityScopedResource()
            defer { if isScoped { url.stopAccessingSecurityScopedResource() } }
            let result = try Library(context).restore(Backup(json: Data(contentsOf: url)))
            let added = switch result.added {
            case 0: "No new quotes."
            case 1: "Imported 1 quote."
            default: "Imported \(result.added) quotes."
            }
            let skipped = switch result.alreadySaved {
            case 0: ""
            case 1: " 1 was already in your library."
            default: " \(result.alreadySaved) were already in your library."
            }
            return .success(added + skipped)
        } catch {
            return .failure(error.localizedDescription)
        }
    }

    private func announce(_ outcome: Outcome) {
        switch outcome {
        case .success(let message), .failure(let message): AccessibilityNotification.Announcement(message).post()
        }
    }
}
