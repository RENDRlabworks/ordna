import BackgroundTasks
import ByheartKit
import SwiftData
import SwiftUI

@main
struct ByheartApp: App {
    @Environment(\.scenePhase) private var scenePhase
    private let store: Result<ModelContainer, Error>

    init() {
        Geist.register()
        PrimerChrome.apply()
        #if DEBUG
        if DemoLibrary.isRequested {
            store = Result { try DemoLibrary.open() }
            return
        }
        #endif
        store = Result { try ByheartStore.open(.app) }
    }

    var body: some Scene {
        WindowGroup {
            switch store {
            case .success(let container): RootView().modelContainer(container)
            case .failure(let error): StoreProblemView(error: error)
            }
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .background { BackgroundSync.schedule() }
        }
        .backgroundTask(.appRefresh(BackgroundSync.identifier)) {
            await BackgroundSync.run()
        }
    }
}

/// The share extension cannot upload to iCloud itself. Waking the app now and then means quotes
/// saved from other apps still reach iCloud when Byheart has not been opened.
enum BackgroundSync {
    static let identifier = (Bundle.main.bundleIdentifier ?? "") + ".sync"

    static func schedule() {
        let request = BGAppRefreshTaskRequest(identifier: identifier)
        request.earliestBeginDate = .now.addingTimeInterval(60 * 60)
        try? BGTaskScheduler.shared.submit(request)
    }

    /// Opening the store at launch already starts the sync. This keeps the app awake while it runs.
    static func run() async {
        schedule()
        try? await Task.sleep(for: .seconds(20))
    }
}

private struct StoreProblemView: View {
    let error: Error

    var body: some View {
        Notice(.danger, symbol: "exclamationmark.octagon") {
            Text("Byheart could not open your library").font(.geist(14, .semibold))
            Text("Nothing was deleted. Restart the app, and if this keeps happening, restart your iPhone.")
            Text(error.localizedDescription).foregroundStyle(Primer.textMuted)
        }
        .padding(16)
        .primerScreen()
    }
}
