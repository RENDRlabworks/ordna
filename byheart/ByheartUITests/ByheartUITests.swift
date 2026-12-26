import XCTest

@MainActor
final class ByheartUITests: XCTestCase {
    private let app = XCUIApplication()

    override func setUp() async throws {
        continueAfterFailure = false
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
        let suggestion = app.buttons["suggest-simplicity"]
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
        app.buttons["Back"].firstMatch.tap()
        app.buttons["Save anyway"].tap()
        waitForCount("2 quotes")
    }

    func testSearchAndTagChips() {
        launch("-demo")
        waitForCount("8 quotes")
        write("optimisme", in: "search-input")
        waitForCount("1 of 8 quotes")
        app.buttons["Clear search"].tap()
        waitForCount("8 quotes")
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
        // Right of the words, where a person taps to carry on writing.
        let note = field("note-input")
        note.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.25)).tap()
        note.typeText(" Updated.")
        app.buttons["save"].tap()
        XCTAssertTrue(app.staticTexts["Read this one every January. Updated."].waitForExistence(timeout: 5), "The cursor was not at the end")
        app.buttons["Copy"].tap()
        // The simulator's clipboard can take several seconds to answer the first time.
        XCTAssertTrue(app.buttons["Copied"].waitForExistence(timeout: 15))
        app.buttons["Delete"].tap()
        XCTAssertTrue(app.buttons["confirm"].waitForExistence(timeout: 5))
        snap("confirm")
        app.buttons["confirm"].tap()
        waitForCount("7 quotes")
    }

    /// Five times and without a pause, because a swipe that only works most of the time is not good enough.
    func testSwipeFromTheEdgeGoesBack() {
        launch("-demo")
        waitForCount("8 quotes")
        for round in 1...5 {
            rows.firstMatch.tap()
            XCTAssertTrue(app.buttons["Copy"].waitForExistence(timeout: 5))
            swipeFromTheEdge(atHeight: app.frame.midY)
            XCTAssertTrue(app.buttons["Copy"].waitForNonExistence(timeout: 5), "Swipe \(round) did not go back")
            waitForCount("8 quotes")
        }

        // There is nothing behind the list, and trying must not leave the app stuck.
        swipeFromTheEdge(atHeight: app.staticTexts["8 quotes"].frame.midY)
        rows.firstMatch.tap()
        XCTAssertTrue(app.buttons["Copy"].waitForExistence(timeout: 5))
        app.swipeUp()
        XCTAssertTrue(app.buttons["Copy"].exists)
    }

    private func swipeFromTheEdge(atHeight y: CGFloat) {
        let corner = app.coordinate(withNormalizedOffset: .zero)
        corner.withOffset(CGVector(dx: 2, dy: y))
            .press(forDuration: 0.05, thenDragTo: corner.withOffset(CGVector(dx: app.frame.width * 0.9, dy: y)))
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

    /// Run once per system appearance. The workflow sets the simulator and names the mode it expects.
    func testScreens() {
        let mode = ProcessInfo.processInfo.environment["APPEARANCE"] ?? "light"
        launch("-demo")
        waitForCount("8 quotes")
        XCTAssertEqual(isDark(XCUIScreen.main.screenshot()), mode == "dark", "The app does not follow the system")
        snap("\(mode)-1-list")
        app.buttons["chip-stoicism"].tap()
        write("life", in: "search-input")
        snap("\(mode)-2-filtering")
        sleep(1)
        snap("\(mode)-2-search")
        app.buttons["Clear"].tap()
        rows.element(boundBy: 0).tap()
        XCTAssertTrue(app.buttons["Copy"].waitForExistence(timeout: 5))
        snap("\(mode)-3-detail")
        app.buttons["Edit"].tap()
        XCTAssertTrue(app.buttons["save"].waitForExistence(timeout: 5))
        snap("\(mode)-4-edit")
        app.buttons["Cancel"].tap()
        app.buttons["Back"].firstMatch.tap()
        app.buttons["Tags"].firstMatch.tap()
        waitForCount("8 tags")
        snap("\(mode)-5-tags")
        app.buttons["tag-design"].tap()
        XCTAssertTrue(app.buttons["save-tag"].waitForExistence(timeout: 5))
        snap("\(mode)-6-tag")
        app.buttons["Back"].firstMatch.tap()
        app.buttons["Back"].firstMatch.tap()
        app.buttons["Export and import"].firstMatch.tap()
        XCTAssertTrue(app.buttons["Import JSON"].waitForExistence(timeout: 5))
        snap("\(mode)-7-transfer")
    }

    /// Looks at one pixel of bare canvas in the left margin.
    private func isDark(_ screenshot: XCUIScreenshot) -> Bool {
        guard let image = screenshot.image.cgImage,
              let pixel = image.cropping(to: CGRect(x: 6, y: image.height / 2, width: 1, height: 1)),
              let context = CGContext(
                  data: nil, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
                  space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
              )
        else { return false }
        context.draw(pixel, in: CGRect(x: 0, y: 0, width: 1, height: 1))
        return context.data!.load(as: UInt8.self) < 64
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
