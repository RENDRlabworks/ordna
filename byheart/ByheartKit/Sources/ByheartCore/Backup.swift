import Foundation

/// The JSON export. Everything needed to rebuild the library on an empty phone.
public struct Backup: Codable, Equatable, Sendable {
    public static let currentVersion = 1

    public struct Tag: Codable, Equatable, Sendable {
        public var name: String
        public var color: String

        public init(name: String, color: String) {
            self.name = name
            self.color = color
        }
    }

    public struct Quote: Codable, Equatable, Sendable {
        public var id: UUID
        public var text: String
        public var author: String
        public var source: String
        public var page: String
        public var note: String
        public var tags: [String]
        public var dateAdded: Date

        public init(id: UUID, text: String, author: String, source: String, page: String, note: String, tags: [String], dateAdded: Date) {
            self.id = id
            self.text = text
            self.author = author
            self.source = source
            self.page = page
            self.note = note
            self.tags = tags
            self.dateAdded = dateAdded
        }

        /// Only `text` is required, so a file written by hand or another tool still imports.
        public init(from decoder: Decoder) throws {
            let values = try decoder.container(keyedBy: CodingKeys.self)
            func string(_ key: CodingKeys) throws -> String { try values.decodeIfPresent(String.self, forKey: key) ?? "" }
            id = try UUID(uuidString: string(.id)) ?? UUID()
            text = try string(.text)
            author = try string(.author)
            source = try string(.source)
            page = try string(.page)
            note = try string(.note)
            tags = try values.decodeIfPresent([String].self, forKey: .tags) ?? []
            dateAdded = try values.decodeIfPresent(Date.self, forKey: .dateAdded) ?? Date()
        }
    }

    public enum ReadError: LocalizedError, Equatable {
        case notABackup
        case newerVersion

        public var errorDescription: String? {
            switch self {
            case .notABackup: "This file is not a Byheart export, so nothing was imported."
            case .newerVersion: "This file came from a newer version of Byheart. Update the app, then import it again."
            }
        }
    }

    public var app = "Byheart"
    public var version = Backup.currentVersion
    public var exportedAt: Date
    public var tags: [Tag]
    public var quotes: [Quote]

    /// Newest first, so the same library always writes the same file.
    public init(exportedAt: Date = Date(), tags: [Tag], quotes: [Quote]) {
        self.exportedAt = exportedAt
        self.tags = tags.sorted { $0.name < $1.name }
        self.quotes = quotes.sorted { ($1.dateAdded, $1.id.uuidString) < ($0.dateAdded, $0.id.uuidString) }
    }

    public init(from decoder: Decoder) throws {
        let values = try decoder.container(keyedBy: CodingKeys.self)
        app = try values.decodeIfPresent(String.self, forKey: .app) ?? "Byheart"
        version = try values.decodeIfPresent(Int.self, forKey: .version) ?? 1
        exportedAt = try values.decodeIfPresent(Date.self, forKey: .exportedAt) ?? Date()
        tags = try values.decodeIfPresent([Tag].self, forKey: .tags) ?? []
        quotes = try values.decode([Quote].self, forKey: .quotes)
    }

    public func json() throws -> Data {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes]
        encoder.dateEncodingStrategy = .custom { date, encoder in
            var value = encoder.singleValueContainer()
            try value.encode(Timestamp.string(from: date))
        }
        return try encoder.encode(self)
    }

    public init(json: Data) throws {
        struct Header: Decodable { var version: Int? }
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .custom { decoder in
            let value = try decoder.singleValueContainer()
            let string = try value.decode(String.self)
            guard let date = Timestamp.date(from: string) else {
                throw DecodingError.dataCorruptedError(in: value, debugDescription: "Unreadable date \(string)")
            }
            return date
        }
        // Checked first, because a newer file may not decode at all.
        if let header = try? decoder.decode(Header.self, from: json), let version = header.version, version > Self.currentVersion {
            throw ReadError.newerVersion
        }
        do {
            self = try decoder.decode(Backup.self, from: json)
        } catch {
            throw ReadError.notABackup
        }
    }

    /// Splits the file into quotes to add and quotes the library already has.
    /// Matching is by id first, then by wording. Repeats inside the file itself are kept,
    /// because saving the same words twice on purpose is allowed.
    public func newQuotes(existingIDs: Set<UUID>, existingKeys: Set<String>) -> (added: [Quote], alreadySaved: Int) {
        var seen = existingIDs
        var added: [Quote] = []
        var alreadySaved = 0
        for quote in quotes where !quote.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            if existingKeys.contains(TextFold.duplicateKey(quote.text)) || !seen.insert(quote.id).inserted {
                alreadySaved += 1
            } else {
                added.append(quote)
            }
        }
        return (added, alreadySaved)
    }
}

/// ISO 8601 in UTC with milliseconds. Built from whole milliseconds, because formatting a
/// fractional `Date` directly can lose one on every trip through a file.
enum Timestamp {
    static func string(from date: Date) -> String {
        let total = Int64((date.timeIntervalSince1970 * 1000).rounded())
        let (seconds, millis) = (total.floorDiv(1000), total.floorMod(1000))
        let stamp = Date(timeIntervalSince1970: TimeInterval(seconds)).formatted(.iso8601)
        let padded = String(repeating: "0", count: 3 - String(millis).count) + String(millis)
        return stamp.dropLast() + "." + padded + "Z"
    }

    static func date(from string: String) -> Date? {
        if string.count == 24, string.hasSuffix("Z"), string.dropLast(4).last == ".", let millis = Int(string.dropLast().suffix(3)) {
            guard let whole = try? Date(string.prefix(19) + "Z", strategy: .iso8601) else { return nil }
            return Date(timeIntervalSince1970: (whole.timeIntervalSince1970 * 1000 + Double(millis)) / 1000)
        }
        return (try? Date(string, strategy: .iso8601))
            ?? (try? Date(string, strategy: Date.ISO8601FormatStyle(includingFractionalSeconds: true)))
    }
}

private extension Int64 {
    func floorMod(_ divisor: Int64) -> Int64 { (self % divisor + divisor) % divisor }
    func floorDiv(_ divisor: Int64) -> Int64 { (self - floorMod(divisor)) / divisor }
}
