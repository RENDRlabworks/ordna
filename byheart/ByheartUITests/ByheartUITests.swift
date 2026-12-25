import XCTest

@MainActor
final class ByheartUITests: XCTestCase {
    private let app = XCUIApplication()

    override func setUp() async throws {
        continueAfterFailure = false
        XCUIDevice.shared.appearance = .light
    }

    private func launch(_ arguments: String...) {
        app.launchArguments = arguments
        app.launch()
    }

    private func snap(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }

    private func field(_ name: String) -> XCUIElement {
        app.descendants(matching: .any).matching(identifier: name).element(boundBy: 0)
    }

    private func write(_ text: String, in name: String) {
        field(name).tap()
        field(name).typeText(text)
    }

    private var rows: XCUIElementQuery { app.buttons.matching(identifier: "quote-row") }

    private func waitForCount(_ text: String) {
        XCTAssertTrue(app.staticTexts[text].waitForExistence(timeout: 5), "Expected \(text)")
    }

    func testAddThenWarnAboutADuplicate() {
        launch("-demo-empty")
        XCTAssertTrue(app.staticTexts["Save your first quote"].waitForExistence(timeout: 10))
        snap("empty")
        app.buttons["Add quote"].firstMatch.tap()
        write("Simplify, simplify.", in: "quote-input")
        write("Thoreau", in: "author-input")
        write("simplicity,wal", in: "tag-input")
        app.buttons["save"].tap()
        waitForCount("1 quote")
        XCTAssertTrue(rows.firstMatch.label.contains("simplicity"))
        XCTAssertTrue(rows.firstMatch.label.contains("wal"))

        app.buttons["Add quote"].firstMatch.tap()
        write("simplify simplify", in: "quote-input")
        write("si", in: "tag-input")
        let suggestion = app.buttons.matching(NSPredicate(format: "label CONTAINS 'simplicity'")).firstMatch
        XCTAssertTrue(suggestion.waitForExistence(timeout: 5))
        sleep(1)
        snap("form-suggestions")
        XCTAssertLessThan(suggestion.frame.maxY, app.keyboards.firstMatch.frame.minY, "The keyboard covers the suggestions")
        suggestion.tap()
        XCTAssertTrue(app.buttons["Remove tag simplicity"].waitForExistence(timeout: 5))
        app.buttons["save"].tap()
        XCTAssertTrue(app.staticTexts["You already saved this quote"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.keyboards.firstMatch.waitForNonExistence(timeout: 5))
        snap("duplicate")
        app.buttons["view-duplicate"].tap()
        XCTAssertTrue(app.staticTexts["Simplify, simplify."].waitForExistence(timeout: 5))
        app.navigationBars.buttons.firstMatch.tap()
        app.buttons["Save anyway"].tap()
        waitForCount("2 quotes")
    }

    func testSearchAndTagChips() {
        launch("-demo")
        waitForCount("8 quotes")
        write("optimisme", in: "search-input")
        waitForCount("1 of 8 quotes")
        app.buttons["Clear search"].tap()
        field("search-input").typeText("life seneca")
        waitForCount("2 of 8 quotes")
        app.buttons["chip-life"].tap()
        waitForCount("1 of 8 quotes")
        app.buttons["Clear"].tap()
        waitForCount("8 quotes")
        write("zzz", in: "search-input")
        XCTAssertTrue(app.staticTexts["No quotes match"].waitForExistence(timeout: 5))
        snap("no-matches")
    }

    func testEditAndDeleteAQuote() {
        launch("-demo")
        waitForCount("8 quotes")
        rows.firstMatch.tap()
        app.buttons["Edit"].tap()
        write(" Updated.", in: "note-input")
        app.buttons["save"].tap()
        XCTAssertTrue(app.staticTexts.containing(NSPredicate(format: "label CONTAINS 'Updated.'")).firstMatch.waitForExistence(timeout: 5))
        app.buttons["Copy"].tap()
        XCTAssertTrue(app.buttons["Copied"].waitForExistence(timeout: 2))
        app.buttons["Delete"].tap()
        XCTAssertTrue(app.buttons["confirm"].waitForExistence(timeout: 5))
        snap("confirm")
        app.buttons["confirm"].tap()
        waitForCount("7 quotes")
    }

    func testSwipeFromTheEdgeGoesBack() {
        launch("-demo")
        waitForCount("8 quotes")
        rows.firstMatch.tap()
        XCTAssertTrue(app.buttons["Copy"].waitForExistence(timeout: 5))
        let edge = app.coordinate(withNormalizedOffset: CGVector(dx: 0.005, dy: 0.5))
        edge.press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.5)))
        waitForCount("8 quotes")
        XCTAssertTrue(app.buttons["Copy"].waitForNonExistence(timeout: 5))
    }

    func testManageTags() {
        launch("-demo")
        waitForCount("8 quotes")
        app.buttons["Tags"].firstMatch.tap()
        waitForCount("8 tags")

        app.buttons["tag-work"].tap()
        app.buttons["Merge into another tag"].tap()
        app.buttons["merge-life"].tap()
        snap("merge")
        app.buttons["merge"].tap()
        waitForCount("7 tags")
        XCTAssertEqual(app.buttons["tag-life"].label, "life, 5 quotes")

        app.buttons["tag-reading"].tap()
        write("s", in: "tag-name")
        app.buttons["Purple"].tap()
        app.buttons["save-tag"].tap()
        XCTAssertTrue(app.buttons["tag-readings"].waitForExistence(timeout: 5))

        app.buttons["tag-readings"].tap()
        app.buttons["Delete tag"].tap()
        XCTAssertTrue(app.buttons["confirm"].waitForExistence(timeout: 5))
        app.buttons["confirm"].tap()
        waitForCount("6 tags")
    }

    func testScreensInLightAndDark() {
        for (mode, name) in [(XCUIDevice.Appearance.light, "light"), (.dark, "dark")] {
            XCUIDevice.shared.appearance = mode
            launch("-demo")
            waitForCount("8 quotes")
            snap("\(name)-1-list")
            app.buttons["chip-stoicism"].tap()
            write("life", in: "search-input")
            snap("\(name)-2-search")
            app.buttons["Clear"].tap()
            rows.element(boundBy: 0).tap()
            XCTAssertTrue(app.buttons["Copy"].waitForExistence(timeout: 5))
            snap("\(name)-3-detail")
            app.buttons["Edit"].tap()
            XCTAssertTrue(app.buttons["save"].waitForExistence(timeout: 5))
            snap("\(name)-4-edit")
            app.buttons["Cancel"].tap()
            app.navigationBars.buttons.firstMatch.tap()
            app.buttons["Tags"].firstMatch.tap()
            waitForCount("8 tags")
            snap("\(name)-5-tags")
            app.buttons["tag-design"].tap()
            XCTAssertTrue(app.buttons["save-tag"].waitForExistence(timeout: 5))
            snap("\(name)-6-tag")
            app.navigationBars.buttons.firstMatch.tap()
            app.navigationBars.buttons.firstMatch.tap()
            app.buttons["Export and import"].firstMatch.tap()
            XCTAssertTrue(app.buttons["Import JSON"].waitForExistence(timeout: 5))
            snap("\(name)-7-transfer")
            app.terminate()
        }
    }

    func testLargestText() {
        app.launchArguments = ["-demo", "-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXL"]
        app.launch()
        waitForCount("8 quotes")
        snap("large-1-list")
        rows.firstMatch.tap()
        XCTAssertTrue(app.buttons["Copy"].waitForExistence(timeout: 5))
        snap("large-2-detail")
    }
}
