import XCTest
@testable import ByheartCore

final class SharedTextTests: XCTestCase {
    func testPlainSelection() {
        XCTAssertEqual(SharedText.draft(from: "  A plain line. \n"), QuoteDraft(text: "A plain line."))
    }

    func testBooks() {
        let shared = """
        \u{201C}You have power over your mind, not outside events.\u{201D}

        Excerpt From
        Meditations
        Marcus Aurelius
        https://books.apple.com/us/book/meditations/id396136148
        This material may be protected by copyright.
        """
        XCTAssertEqual(SharedText.draft(from: shared), QuoteDraft(
            text: "You have power over your mind, not outside events.", author: "Marcus Aurelius", source: "Meditations"
        ))
    }

    func testBooksWithoutAnAuthor() {
        let draft = SharedText.draft(from: "\u{201C}Line\u{201D}\r\n\r\nExcerpt From\r\nField Notes\r\nThis material may be protected by copyright.")
        XCTAssertEqual(draft, QuoteDraft(text: "Line", source: "Field Notes"))
    }

    func testOlderBooks() {
        let draft = SharedText.draft(from: "\u{201C}Line one\nLine two\u{201D}\n\nExcerpt From: Ursula K. Le Guin. \u{201C}The Dispossessed.\u{201D} Apple Books. https://books.apple.com/x")
        XCTAssertEqual(draft, QuoteDraft(text: "Line one\nLine two", author: "Ursula K. Le Guin", source: "The Dispossessed"))
    }

    func testOnlyOneWrappingPairOfMarksIsRemoved() {
        XCTAssertEqual(SharedText.unquoted("\u{201C}Whole.\u{201D}"), "Whole.")
        XCTAssertEqual(SharedText.unquoted("\"Whole.\""), "Whole.")
        XCTAssertEqual(SharedText.unquoted("\u{201C}He said \u{201C}go\u{201D} twice\u{201D}"), "He said \u{201C}go\u{201D} twice")
        for kept in ["\u{201C}One,\u{201D} she said, \u{201C}two.\u{201D}", "\"One,\" she said, \"two.\"", "\u{201C}Open only", "\"\""] {
            XCTAssertEqual(SharedText.unquoted(kept), kept)
        }
    }

    func testWebPage() {
        let draft = SharedText.draft(selection: " Picked words ", pageTitle: "An\n Essay ", pageAuthor: "Zadie Smith")
        XCTAssertEqual(draft, QuoteDraft(text: "Picked words", author: "Zadie Smith", source: "An Essay"))
        XCTAssertEqual(SharedText.draft(selection: "", pageTitle: "T", pageAuthor: "https://example.com/me").author, "")
    }

    func testDraftCleaningAndShareText() {
        var draft = QuoteDraft(text: "\n Words \n", author: " A  B ", source: " S\n", page: " 12 ", note: " n ", tags: ["x", "X", ""])
        XCTAssertTrue(draft.isSavable)
        draft = draft.cleaned
        XCTAssertEqual(draft, QuoteDraft(text: "Words", author: "A B", source: "S", page: "12", note: "n", tags: ["x"]))
        XCTAssertEqual(draft.shareText, "\u{201C}Words\u{201D}\nA B, S, p. 12")
        XCTAssertEqual(QuoteDraft(text: "Words", page: "Chapter 3").shareText, "\u{201C}Words\u{201D}\nChapter 3")
        XCTAssertEqual(QuoteDraft(text: "Words").shareText, "\u{201C}Words\u{201D}")
        XCTAssertFalse(QuoteDraft(text: " \n ").isSavable)
    }

    func testDuplicateKey() {
        let key = TextFold.duplicateKey("Don\u{2019}t panic!")
        for same in ["don't panic", " \u{201C}Don't  panic.\u{201D}\n", "DON\u{2019}T\nPANIC"] { XCTAssertEqual(TextFold.duplicateKey(same), key) }
        XCTAssertNotEqual(TextFold.duplicateKey("Do panic"), key)
        XCTAssertNotEqual(TextFold.duplicateKey("\u{1F30A}"), TextFold.duplicateKey("\u{1F525}"))
    }
}
