import XCTest
@testable import ByheartCore

final class BackupTests: XCTestCase {
    private func quote(_ text: String, id: UUID = UUID(), author: String = "", tags: [String] = [], at time: TimeInterval = 1_700_000_000) -> Backup.Quote {
        Backup.Quote(id: id, text: text, author: author, source: "", page: "", note: "", tags: tags, dateAdded: Date(timeIntervalSince1970: time))
    }

    func testRoundTripIsByteForByte() throws {
        let tricky = "Line one\nLine \"two\" \\ / \u{201C}curly\u{201D} \u{1F30A}\ttab caf\u{00E9} cafe\u{301}"
        let first = Backup(
            exportedAt: Date(timeIntervalSince1970: 1_766_000_000.123),
            tags: [.init(name: "unused", color: "cfd3d7"), .init(name: "life", color: "0e8a16")],
            quotes: (0..<200).map { index in
                Backup.Quote(id: UUID(), text: tricky + "\(index)", author: "A", source: "S", page: "xii", note: "n\n\nm", tags: ["life"],
                             dateAdded: Date(timeIntervalSince1970: 1_766_000_000 + Double(index) * 1234.56789))
            }
        )
        let data = try first.json()
        let second = try Backup(json: data)
        XCTAssertEqual(try second.json(), data)
        XCTAssertEqual(second.quotes.map(\.text), first.quotes.map(\.text))
        XCTAssertEqual(second.tags, first.tags)
        XCTAssertTrue(second.newQuotes(existingIDs: Set(first.quotes.map(\.id)), existingKeys: []).added.isEmpty)
    }

    func testTimestampsNeverDrift() {
        for index in 0..<20_000 {
            let date = Date(timeIntervalSince1970: -5_000_000 + Double(index) * 98_765.4321)
            let string = Timestamp.string(from: date)
            let back = Timestamp.date(from: string)!
            XCTAssertEqual(Timestamp.string(from: back), string)
            XCTAssertEqual(back.timeIntervalSince1970, date.timeIntervalSince1970, accuracy: 0.0006)
        }
        XCTAssertEqual(Timestamp.string(from: Date(timeIntervalSince1970: 0.007)), "1970-01-01T00:00:00.007Z")
        XCTAssertEqual(Timestamp.date(from: "2024-02-29T10:00:00Z"), Date(timeIntervalSince1970: 1_709_200_800))
        XCTAssertEqual(Timestamp.date(from: "2024-02-29T12:00:00+02:00"), Date(timeIntervalSince1970: 1_709_200_800))
        XCTAssertNil(Timestamp.date(from: "yesterday"))
    }

    func testMinimalFile() throws {
        let backup = try Backup(json: Data(#"{"quotes":[{"text":"Only words"}]}"#.utf8))
        XCTAssertEqual(backup.quotes.map(\.text), ["Only words"])
        XCTAssertEqual(backup.quotes[0].tags, [])
    }

    func testRejectsOtherFiles() {
        func error(_ json: String) -> Backup.ReadError? {
            do { _ = try Backup(json: Data(json.utf8)); return nil } catch { return error as? Backup.ReadError }
        }
        XCTAssertEqual(error("not json"), .notABackup)
        XCTAssertEqual(error("[]"), .notABackup)
        XCTAssertEqual(error(#"{"tags":[]}"#), .notABackup)
        XCTAssertEqual(error(#"{"quotes":[{"text":"a","dateAdded":"soon"}]}"#), .notABackup)
        XCTAssertEqual(error(#"{"version":2,"quotes":{"new":"shape"}}"#), .newerVersion)
    }

    func testImportSkipsWhatIsAlreadyThere() {
        let known = quote("Known by id")
        let twice = [quote("Said twice", at: 2), quote("Said twice!", at: 1)]
        let file = Backup(tags: [], quotes: [known, quote("KNOWN by   words."), quote("  ")] + twice)
        let plan = file.newQuotes(existingIDs: [known.id], existingKeys: [TextFold.duplicateKey("Known by words")])
        XCTAssertEqual(plan.alreadySaved, 2)
        XCTAssertEqual(plan.added.map(\.text), ["Said twice", "Said twice!"])
    }

    func testMarkdown() {
        var entry = quote("First *line*\n\n# not a heading", author: "Ann_e", tags: ["life", "time"], at: 1_700_000_000)
        entry.source = "Book"
        entry.page = "12"
        entry.note = "Why it matters"
        let text = Backup(exportedAt: Date(timeIntervalSince1970: 1_700_000_000), tags: [], quotes: [entry]).markdown()
        XCTAssertTrue(text.hasPrefix("# Byheart\n\n1 quote, exported 2023-11-1"))
        XCTAssertTrue(text.contains("> First \\*line\\*\n>\n> \\# not a heading\n\nAnn\\_e, *Book*, p. 12\n\nNote: Why it matters\n\nTags: life, time\n\nAdded 2023-11-1"))
        XCTAssertTrue(text.hasSuffix("\n"))
        XCTAssertEqual(Backup.escaped("1. one"), "1\\. one")
        XCTAssertEqual(Backup.escaped("1984 was"), "1984 was")
    }
}
