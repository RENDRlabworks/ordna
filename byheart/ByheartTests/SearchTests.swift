import XCTest
@testable import ByheartCore

final class SearchTests: XCTestCase {
    private func matches(_ typed: String, text: String = "", author: String = "", source: String = "", tags: [String] = []) -> Bool {
        SearchQuery(typed).matches(SearchText(text: text, author: author, source: source, tags: tags))
    }

    private func marked(_ typed: String, _ text: String) -> [String] {
        SearchQuery(typed).segments(in: text).filter(\.isMatch).map(\.text)
    }

    func testFindsEveryField() {
        XCTAssertTrue(matches("river", text: "No man steps in the same river twice"))
        XCTAssertTrue(matches("heracl", author: "Heraclitus"))
        XCTAssertTrue(matches("fragm", source: "Fragments"))
        XCTAssertTrue(matches("change", tags: ["change"]))
        XCTAssertFalse(matches("ocean", text: "river", author: "Heraclitus", source: "Fragments", tags: ["change"]))
    }

    func testIgnoresCaseAccentsAndCurlyPunctuation() {
        XCTAssertTrue(matches("CAMUS", author: "Albert Camus"))
        XCTAssertTrue(matches("etranger", source: "L\u{2019}\u{00C9}tranger"))
        XCTAssertTrue(matches("\u{00E9}tranger", source: "L'Etranger"))
        XCTAssertTrue(matches("don't", text: "don\u{2019}t panic"))
        XCTAssertTrue(matches("don\u{2019}t", text: "don't panic"))
        XCTAssertTrue(matches("cafe", text: "cafe\u{301}"))
    }

    func testEveryWordMustMatchButInAnyFieldAndOrder() {
        XCTAssertTrue(matches("time seneca", text: "It is not that we have a short time to live", author: "Seneca"))
        XCTAssertFalse(matches("time plato", text: "It is not that we have a short time to live", author: "Seneca"))
    }

    func testFieldsDoNotRunTogether() {
        XCTAssertFalse(matches("endseneca", text: "the end", author: "Seneca"))
    }

    func testBlankSearchMatchesEverything() {
        XCTAssertTrue(SearchQuery("  \n ").isEmpty)
        XCTAssertTrue(matches("   ", text: "anything"))
        XCTAssertEqual(marked(" ", "anything"), [])
    }

    func testHighlightsTheOriginalSpelling() {
        XCTAssertEqual(marked("etranger", "L\u{2019}\u{00C9}tranger, \u{00E9}tranger"), ["\u{00C9}tranger", "\u{00E9}tranger"])
        XCTAssertEqual(marked("don't", "\u{201C}Don\u{2019}t\u{201D} he said"), ["Don\u{2019}t"])
        XCTAssertEqual(marked("cafe", "a cafe\u{301} here"), ["cafe\u{301}"])
        XCTAssertEqual(marked("quiet", "\u{1F30A}\u{1F30A} the quiet sea"), ["quiet"])
    }

    func testOverlappingWordsMerge() {
        XCTAssertEqual(marked("cour rage", "Courage"), ["Courage"])
        XCTAssertEqual(marked("a an", "banana"), ["anana"])
    }

    func testSegmentsRebuildTheText() {
        let text = "Caf\u{00E9} society\u{2014}na\u{00EF}ve \u{1F468}\u{200D}\u{1F469}\u{200D}\u{1F467} and \u{201C}proud\u{201D}"
        for typed in ["cafe", "naive proud", "e", "zzz", "-", ""] {
            XCTAssertEqual(SearchQuery(typed).segments(in: text).map(\.text).joined(), text)
        }
    }

    func testExcerptKeepsEarlyMatchesInPlace() {
        XCTAssertEqual(SearchQuery("river").excerpt(of: "the same river twice"), "the same river twice")
        XCTAssertEqual(SearchQuery("").excerpt(of: "the same river twice"), "the same river twice")
        XCTAssertEqual(SearchQuery("zzz").excerpt(of: "the same river twice"), "the same river twice")
    }

    func testExcerptBringsLateMatchesIntoView() {
        let text = String(repeating: "filler words here ", count: 40) + "and finally the lighthouse appeared"
        let excerpt = SearchQuery("lighthouse").excerpt(of: text)
        XCTAssertTrue(excerpt.hasPrefix("\u{2026}"))
        XCTAssertFalse(excerpt.hasPrefix("\u{2026} "))
        let position = excerpt.distance(from: excerpt.startIndex, to: excerpt.range(of: "lighthouse")!.lowerBound)
        XCTAssertLessThan(position, 30)
    }

    func testExcerptSurvivesOneVeryLongWord() {
        let text = String(repeating: "a", count: 300) + "needle"
        XCTAssertEqual(SearchQuery("needle").excerpt(of: text), "\u{2026}needle")
    }

    /// Anything the list filter accepts because of its text must also have something to highlight.
    func testFilterAndHighlightAgree() {
        let samples = ["Stra\u{00DF}e", "\u{0130}stanbul", "\u{FF28}\u{FF45}\u{FF4C}\u{FF4C}\u{FF4F}", "na\u{00EF}ve", "\u{0395}\u{03BB}\u{03BB}\u{03AC}\u{03B4}\u{03B1}", "e\u{301}t\u{E9}", "\u{D55C}\u{AE00}", "\u{65E5}\u{672C}\u{8A9E}"]
        let searches = ["strasse", "stra\u{00DF}e", "istanbul", "hello", "naive", "\u{03B5}\u{03BB}\u{03BB}\u{03B1}\u{03B4}\u{03B1}", "ete", "\u{D55C}", "\u{672C}"]
        for sample in samples {
            for typed in searches where matches(typed, text: sample) {
                XCTAssertFalse(marked(typed, sample).isEmpty, "\(typed) found \(sample) without a highlight")
            }
        }
        XCTAssertTrue(matches("istanbul", text: "\u{0130}stanbul"))
        XCTAssertTrue(matches("hello", text: "\u{FF28}\u{FF45}\u{FF4C}\u{FF4C}\u{FF4F}"))
    }

    func testTenThousandQuotesFilterWithinAFrameOrTwo() {
        let words = "the unexamined life is not worth living and we suffer more in imagination than reality".split(separator: " ")
        let library = (0..<10_000).map { index in
            SearchText(text: (0..<50).map { String(words[(index * 7 + $0 * 3) % words.count]) }.joined(separator: " "),
                       author: "Author \(index)", source: "Source", tags: ["life"])
        }
        let start = Date()
        let query = SearchQuery("imagin 9999")
        XCTAssertEqual(library.filter(query.matches).count, 1)
        let elapsed = Date().timeIntervalSince(start)
        print("10,000 quotes filtered in \(Int(elapsed * 1000)) ms")
        XCTAssertLessThan(elapsed, 0.5)
    }
}
