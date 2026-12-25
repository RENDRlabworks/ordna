import XCTest
@testable import ByheartCore

final class TagAndColorTests: XCTestCase {
    func testCleaningAndKeys() {
        XCTAssertEqual(TagName.clean("  #deep   work, "), "deep work")
        XCTAssertEqual(TagName.clean(" # "), "")
        XCTAssertEqual(TagName.key("Caf\u{00E9}"), TagName.key("cafe"))
        XCTAssertEqual(TagName.unique(["Life", "life", " ", "Work", "#LIFE"]), ["Life", "Work"])
    }

    func testCommasFinishTagsAndKeepTheRest() {
        func check(_ typed: String, _ finished: [String], _ rest: String, line: UInt = #line) {
            let split = TagName.split(typed)
            XCTAssertEqual(split.finished, finished, line: line)
            XCTAssertEqual(split.rest, rest, line: line)
        }
        check("work", [], "work")
        check("work,", ["work"], "")
        check("simplicity,wal", ["simplicity"], "wal")
        check("deep work, #life,  sel", ["deep work", "life"], "sel")
        check(",", [], "")
    }

    func testSuggestionsRankPrefixesFirst() {
        let names = ["wise art", "smart", "art", "Artists", "zen"]
        XCTAssertEqual(TagName.suggestions(for: "AR", from: names, excluding: []), ["art", "Artists", "wise art", "smart"])
        XCTAssertEqual(TagName.suggestions(for: "ar", from: names, excluding: ["ART"]), ["Artists", "wise art", "smart"])
        XCTAssertEqual(TagName.suggestions(for: "", from: names, excluding: [], limit: 2), ["wise art", "smart"])
        XCTAssertEqual(TagName.suggestions(for: "q", from: names, excluding: []), [])
    }

    func testPickedColorsStayDistinctThenReuseTheLeastUsed() {
        var used: [String] = []
        for _ in LabelPalette.swatches { used.append(LabelPalette.pick(avoiding: used)) }
        XCTAssertEqual(Set(used).count, LabelPalette.swatches.count)
        XCTAssertEqual(LabelPalette.pick(avoiding: used), used[0])
        XCTAssertEqual(LabelPalette.pick(avoiding: [used[0].uppercased()]), used[1])
    }

    func testHex() {
        XCTAssertEqual(RGB(hex: "#ffffff"), RGB(red: 1, green: 1, blue: 1))
        XCTAssertEqual(RGB(hex: "000000"), RGB(red: 0, green: 0, blue: 0))
        for bad in ["", "fff", "gggggg", "+12345", "#1234567"] { XCTAssertNil(RGB(hex: bad), bad) }
    }

    func testHSLRoundTrip() {
        for swatch in LabelPalette.swatches {
            let color = RGB(hex: swatch.hex)!
            let (hue, saturation, lightness) = color.hsl
            let back = RGB(hue: hue, saturation: saturation, lightness: lightness)
            XCTAssertEqual(back.red, color.red, accuracy: 0.001, swatch.name)
            XCTAssertEqual(back.green, color.green, accuracy: 0.001, swatch.name)
            XCTAssertEqual(back.blue, color.blue, accuracy: 0.001, swatch.name)
        }
    }

    func testLabelInkMatchesGitHub() {
        let white = RGB(red: 1, green: 1, blue: 1), black = RGB(red: 0, green: 0, blue: 0)
        XCTAssertEqual(LabelColors(RGB(hex: "d73a4a")!, dark: false).foreground, white)
        XCTAssertEqual(LabelColors(RGB(hex: "fbca04")!, dark: false).foreground, black)
        XCTAssertEqual(LabelColors(RGB(hex: "a2eeef")!, dark: false).foreground, black)
        XCTAssertEqual(LabelColors(RGB(hex: "ffffff")!, dark: false).borderOpacity, 1)
        XCTAssertEqual(LabelColors(RGB(hex: "d73a4a")!, dark: false).borderOpacity, 0)
    }

    func testPillsStayReadable() {
        func luminance(_ color: RGB) -> Double {
            func linear(_ value: Double) -> Double { value <= 0.04045 ? value / 12.92 : pow((value + 0.055) / 1.055, 2.4) }
            return 0.2126 * linear(color.red) + 0.7152 * linear(color.green) + 0.0722 * linear(color.blue)
        }
        func contrast(_ a: RGB, _ b: RGB) -> Double {
            let (x, y) = (luminance(a), luminance(b))
            return (max(x, y) + 0.05) / (min(x, y) + 0.05)
        }
        func mix(_ top: RGB, _ opacity: Double, over base: RGB) -> RGB {
            RGB(red: top.red * opacity + base.red * (1 - opacity),
                green: top.green * opacity + base.green * (1 - opacity),
                blue: top.blue * opacity + base.blue * (1 - opacity))
        }
        let night = RGB(hex: "0d1117")!
        for swatch in LabelPalette.swatches {
            let color = RGB(hex: swatch.hex)!
            let light = LabelColors(color, dark: false), dark = LabelColors(color, dark: true)
            let onLight = contrast(light.foreground, light.background)
            let onDark = contrast(dark.foreground, mix(dark.background, dark.backgroundOpacity, over: night))
            XCTAssertGreaterThan(onLight, 4.0, "\(swatch.name) light \(onLight)")
            XCTAssertGreaterThan(onDark, 4.5, "\(swatch.name) dark \(onDark)")
        }
    }
}
