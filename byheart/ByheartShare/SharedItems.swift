import ByheartCore
import Foundation
import UniformTypeIdentifiers

/// Reads whatever the other app shared: a Safari page, selected text or a link.
@MainActor
enum SharedItems {
    static func draft(from items: [NSExtensionItem]) async -> QuoteDraft {
        let providers = items.flatMap { $0.attachments ?? [] }
        let caption = items.lazy.compactMap { $0.attributedContentText?.string }.first { !$0.isEmpty } ?? ""

        if let page = await first(.propertyList, in: providers, as: { ($0 as? NSDictionary).flatMap(Page.init) }) {
            return SharedText.draft(selection: page.selection, pageTitle: page.title, pageAuthor: page.author)
        }

        let text = await first(.plainText, in: providers, as: string) ?? caption
        let link = await first(.url, in: providers, as: { $0 as? URL }) ?? URL(string: text).flatMap { $0.host() == nil ? nil : $0 }
        // A bare link has no words to quote, but it does say where they will come from.
        if let link, text.isEmpty || text == link.absoluteString {
            return QuoteDraft(source: caption.isEmpty || caption == link.absoluteString ? link.host() ?? "" : caption)
        }
        return SharedText.draft(from: text)
    }

    private struct Page: Sendable {
        let selection, title, author: String

        init?(_ results: NSDictionary) {
            guard let values = results[NSExtensionJavaScriptPreprocessingResultsKey] as? [String: Any] else { return nil }
            selection = values["selection"] as? String ?? ""
            title = values["title"] as? String ?? ""
            author = values["author"] as? String ?? ""
        }
    }

    private nonisolated static func string(_ item: Any?) -> String? {
        switch item {
        case let string as String: string
        case let styled as NSAttributedString: styled.string
        case let data as Data: String(data: data, encoding: .utf8)
        case let file as URL where file.isFileURL: try? String(contentsOf: file, encoding: .utf8)
        default: nil
        }
    }

    private static func first<Value: Sendable>(
        _ type: UTType, in providers: [NSItemProvider], as read: @escaping @Sendable (Any?) -> Value?
    ) async -> Value? {
        for provider in providers where provider.hasItemConformingToTypeIdentifier(type.identifier) {
            let value: Value? = await withCheckedContinuation { continuation in
                provider.loadItem(forTypeIdentifier: type.identifier) { item, _ in
                    continuation.resume(returning: read(item))
                }
            }
            if let value { return value }
        }
        return nil
    }
}
