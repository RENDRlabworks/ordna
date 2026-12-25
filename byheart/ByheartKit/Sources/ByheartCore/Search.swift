import Foundation

/// The searchable words of one quote, folded once so each keystroke only compares bytes.
public struct SearchText: Equatable, Sendable {
    let bytes: [UInt8]

    public init(text: String, author: String, source: String, tags: [String]) {
        let fields = [text, author, source] + tags
        bytes = Array(TextFold.fold(fields.joined(separator: "\n")).utf8)
    }

    func contains(_ needle: [UInt8]) -> Bool {
        bytes.withUnsafeBytes { hay in
            needle.withUnsafeBytes { pin in
                guard let hayStart = hay.baseAddress, let pinStart = pin.baseAddress else { return pin.isEmpty }
                return memmem(hayStart, hay.count, pinStart, pin.count) != nil
            }
        }
    }
}

/// What was typed in the search box. A quote matches when every word is found somewhere in it.
public struct SearchQuery: Equatable, Sendable {
    public struct Segment: Equatable, Sendable {
        public let text: String
        public let isMatch: Bool
    }

    let terms: [String]
    private let needles: [[UInt8]]

    public init(_ typed: String) {
        var seen = Set<String>()
        terms = TextFold.fold(typed)
            .split(whereSeparator: \.isWhitespace)
            .map(String.init)
            .filter { seen.insert($0).inserted }
        needles = terms.map { Array($0.utf8) }
    }

    public var isEmpty: Bool { terms.isEmpty }

    public func matches(_ text: SearchText) -> Bool {
        needles.allSatisfy(text.contains)
    }

    /// Where the typed words appear in `text`, in order and never overlapping.
    public func ranges(in text: String) -> [Range<String.Index>] {
        guard !isEmpty, !text.isEmpty else { return [] }
        let plain = TextFold.straighten(text)
        var found: [Range<Int>] = []
        for term in terms {
            var start = plain.startIndex
            while start < plain.endIndex,
                  let hit = plain.range(of: term, options: TextFold.options, range: start..<plain.endIndex),
                  !hit.isEmpty {
                found.append(hit.lowerBound.utf16Offset(in: plain)..<hit.upperBound.utf16Offset(in: plain))
                start = hit.upperBound
            }
        }
        found.sort { $0.lowerBound < $1.lowerBound }

        var merged: [Range<Int>] = []
        for range in found {
            if let last = merged.last, range.lowerBound <= last.upperBound {
                merged[merged.count - 1] = last.lowerBound..<max(last.upperBound, range.upperBound)
            } else {
                merged.append(range)
            }
        }
        return merged.map {
            String.Index(utf16Offset: $0.lowerBound, in: text)..<String.Index(utf16Offset: $0.upperBound, in: text)
        }
    }

    /// `text` cut into matched and unmatched pieces that join back into the original.
    public func segments(in text: String) -> [Segment] {
        var pieces: [Segment] = []
        var cursor = text.startIndex
        for range in ranges(in: text) {
            if cursor < range.lowerBound { pieces.append(Segment(text: String(text[cursor..<range.lowerBound]), isMatch: false)) }
            pieces.append(Segment(text: String(text[range]), isMatch: true))
            cursor = range.upperBound
        }
        if cursor < text.endIndex { pieces.append(Segment(text: String(text[cursor...]), isMatch: false)) }
        return pieces
    }

    /// The part of a quote to show in a three line row. When the first match sits past `visible`
    /// characters, the excerpt starts just before it so the highlight is never cut off.
    public func excerpt(of text: String, visible: Int = 70, limit: Int = 400) -> String {
        guard let first = ranges(in: text).first,
              text.distance(from: text.startIndex, to: first.upperBound) > visible
        else { return String(text.prefix(limit)) }

        let earliest = text.index(first.lowerBound, offsetBy: -min(24, visible / 2), limitedBy: text.startIndex) ?? text.startIndex
        let start = text[earliest..<first.lowerBound].firstIndex(where: \.isWhitespace).map(text.index(after:)) ?? first.lowerBound
        return "\u{2026}" + text[start...].prefix(limit)
    }
}
