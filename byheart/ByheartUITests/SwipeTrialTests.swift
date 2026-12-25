import XCTest

/// Temporary: compares ways to keep swiping back.
@MainActor
final class SwipeTrialTests: XCTestCase {
    func testReplace() { run("replace") }
    func testForward() { run("forward") }
    func testSystem() { run("system") }

    private func run(_ mode: String) {
        let app = XCUIApplication()
        app.launchArguments = ["-demo", "-swipe-\(mode)"]
        app.launch()
        let copy = app.buttons["Copy"]
        let row = app.buttons.matching(identifier: "quote-row").firstMatch
        for (kind, start, tries) in [("edge", 2.0, 10), ("middle", 120.0, 5)] {
            var worked = 0
            for _ in 0..<tries {
                guard row.waitForExistence(timeout: 5) else { break }
                row.tap()
                guard copy.waitForExistence(timeout: 5) else { continue }
                usleep(700_000)
                let corner = app.coordinate(withNormalizedOffset: .zero)
                corner.withOffset(CGVector(dx: start, dy: 437))
                    .press(forDuration: 0.05, thenDragTo: corner.withOffset(CGVector(dx: 362, dy: 437)))
                if copy.waitForNonExistence(timeout: 3) { worked += 1 } else { app.buttons["Back"].firstMatch.tap() }
            }
            print("TRIAL \(mode) \(kind): \(worked) of \(tries)")
        }
    }
}
