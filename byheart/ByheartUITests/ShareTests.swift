import XCTest

/// Saves from Safari's real share sheet into the real store in the App Group, then looks in the app.
@MainActor
final class ShareTests: XCTestCase {
    private let app = XCUIApplication()
    private let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")

    override func setUp() async throws {
        continueAfterFailure = false
        app.launch()
        XCTAssertTrue(app.buttons["Add quote"].firstMatch.waitForExistence(timeout: 20), "The synced store did not open")
        safari.launch()
        safari.open(URL(string: "https://example.com")!)
    }

    /// The toolbar's Share button sends the page, so the source fills itself in.
    func testSharePageWithSelection() {
        select(paragraph: "This domain is for use")
        record("page-1-selected")
        safari.buttons["MoreMenuButton"].firstMatch.tap()
        let share = item("Share")
        if !share.waitForExistence(timeout: 3) { safari.buttons["MoreMenuButton"].firstMatch.tap() }
        record("page-2-menu")
        share.tap()
        saveFromShareSheet("page", source: "Example Domain")
    }

    /// Share in the menu over selected text sends only the words.
    func testShareSelectedText() {
        select(paragraph: "Este dominio")
        record("text-1-callout")
        let share = item("Share")
        for _ in 0..<3 where !share.exists {
            item("Show more items", "Forward", "chevron.forward").tap()
            sleep(1)
        }
        record("text-2-callout")
        share.tap()
        saveFromShareSheet("text", source: nil)
    }

    private func select(paragraph: String) {
        let text = safari.staticTexts.containing(NSPredicate(format: "label BEGINSWITH %@", paragraph)).firstMatch
        XCTAssertTrue(text.waitForExistence(timeout: 30))
        // Safari covers the page with a tip the first time, and any touch only closes the tip.
        let tip = safari.buttons["xmark.circle.fill"].firstMatch
        if tip.waitForExistence(timeout: 5) { tip.tap() }
        sleep(1)
        text.press(forDuration: 1.2)
        XCTAssertTrue(item("Copy").waitForExistence(timeout: 5), "No text was selected")
    }

    private func item(_ labels: String...) -> XCUIElement {
        let matches = labels.map { NSPredicate(format: "label BEGINSWITH %@ OR identifier == %@", $0, $0) }
        let types = NSPredicate(format: "elementType IN %@", [XCUIElement.ElementType.button, .menuItem, .cell].map(\.rawValue))
        let query = NSCompoundPredicate(andPredicateWithSubpredicates: [types, NSCompoundPredicate(orPredicateWithSubpredicates: matches)])
        return safari.descendants(matching: .any).matching(query).firstMatch
    }

    private func saveFromShareSheet(_ name: String, source: String?) {
        sleep(3)
        record("\(name)-3-share-sheet")
        let byheart = item("Byheart")
        if !byheart.waitForExistence(timeout: 5) {
            item("More").tap()
            sleep(2)
            record("\(name)-4-more")
        }
        byheart.tap()

        let quote = safari.descendants(matching: .any).matching(identifier: "quote-input").firstMatch
        XCTAssertTrue(quote.waitForExistence(timeout: 15), "The form did not open")
        sleep(1)
        record("\(name)-5-form")
        let words = quote.value as? String ?? ""
        XCTAssertFalse(words.isEmpty || words == "What did they say?", "The selected text was not filled in")
        if let source {
            XCTAssertEqual(safari.descendants(matching: .any).matching(identifier: "source-input").firstMatch.value as? String, source)
        }
        safari.buttons["save"].firstMatch.tap()
        XCTAssertTrue(quote.waitForNonExistence(timeout: 5), "One tap did not save")

        app.activate()
        let row = app.buttons.matching(NSPredicate(format: "identifier == 'quote-row' AND label CONTAINS %@", words)).firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 10), "The app did not pick up the shared quote")
        record("\(name)-6-saved")
    }

    /// Keeps a picture and the element tree, because share sheets change between iOS versions.
    private func record(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        let tree = XCTAttachment(string: safari.debugDescription)
        tree.name = "\(name)-tree"
        for attachment in [shot, tree] {
            attachment.lifetime = .keepAlways
            add(attachment)
        }
    }
}
