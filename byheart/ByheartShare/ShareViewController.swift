import ByheartCore
import ByheartKit
import SwiftData
import SwiftUI
import UIKit

@objc(ShareViewController)
final class ShareViewController: UIViewController {
    override func viewDidLoad() {
        super.viewDidLoad()
        Geist.register()
        PrimerChrome.apply()
        view.backgroundColor = UIColor(Primer.canvas)
        let items = extensionContext?.inputItems.compactMap { $0 as? NSExtensionItem } ?? []
        Task {
            let draft = await SharedItems.draft(from: items)
            show(draft)
        }
    }

    private func show(_ draft: QuoteDraft) {
        let close: () -> Void = { [weak self] in
            self?.extensionContext?.completeRequest(returningItems: nil)
        }
        let screen = UIHostingController(rootView: ShareScreen(
            store: Result { try ByheartStore.open(.shareExtension) }, draft: draft, close: close
        ))
        addChild(screen)
        screen.view.frame = view.bounds
        screen.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(screen.view)
        screen.didMove(toParent: self)
    }
}

private struct ShareScreen: View {
    let store: Result<ModelContainer, Error>
    let draft: QuoteDraft
    let close: () -> Void

    var body: some View {
        switch store {
        case .success(let container):
            QuoteForm(.share, prefilled: draft, onClose: close).modelContainer(container)
        case .failure(let error):
            VStack(alignment: .leading, spacing: 16) {
                Notice(.danger, symbol: "exclamationmark.octagon") {
                    Text("Byheart could not open your library, so this quote is not saved.").font(.geist(14, .semibold))
                    Text(error.localizedDescription)
                }
                Button("Close", action: close).buttonStyle(PrimerButtonStyle(fillsWidth: true))
                Spacer()
            }
            .padding(16)
            .primerScreen()
        }
    }
}
