import XCTest

/// Uses the real store in the App Group: saves from Safari's share sheet, then looks in the app.
@MainActor
final class ShareTests: XCTestCase {
    func testSaveFromSafari() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.staticTexts["Save your first quote"].waitForExistence(timeout: 20), "The synced store did not open")

        let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        safari.launch()
        safari.open(URL(string: "https://example.com")!)
        XCTAssertTrue(safari.staticTexts["Example Domain"].waitForExistence(timeout: 30))
        snap("safari-1-page")
        print(safari.debugDescription)

        safari.staticTexts["Example Domain"].press(forDuration: 1.2)
        snap("safari-2-selection")
        let share = safari.buttons["ShareButton"].exists ? safari.buttons["ShareButton"] : safari.buttons["Share"].firstMatch
        if !share.exists { safari.buttons["MoreMenuButton"].firstMatch.tap() }
        safari.buttons["Share"].firstMatch.tap()
        sleep(2)
        snap("safari-3-share-sheet")
        print(safari.debugDescription)

        let byheart = safari.cells["Byheart"].firstMatch
        if !byheart.waitForExistence(timeout: 5) {
            safari.cells["More"].firstMatch.tap()
            sleep(1)
            snap("safari-4-more")
        }
        safari.descendants(matching: .any)["Byheart"].firstMatch.tap()
        sleep(3)
        snap("safari-5-form")
        print(safari.debugDescription)

        let save = safari.buttons["save"].firstMatch
        XCTAssertTrue(save.waitForExistence(timeout: 10))
        save.tap()
        sleep(1)

        app.activate()
        XCTAssertTrue(app.staticTexts["1 quote"].waitForExistence(timeout: 10), "The app did not pick up the shared quote")
        snap("safari-6-saved")
    }

    private func snap(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }
}
