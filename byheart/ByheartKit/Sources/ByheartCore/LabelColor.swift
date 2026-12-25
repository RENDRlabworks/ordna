import Foundation

public struct RGB: Equatable, Sendable {
    public let red, green, blue: Double

    /// Reads `d73a4a` or `#d73a4a`.
    public init?(hex: String) {
        let digits = hex.hasPrefix("#") ? hex.dropFirst() : hex[...]
        guard digits.count == 6, digits.allSatisfy(\.isHexDigit), let value = Int(digits, radix: 16) else { return nil }
        red = Double(value >> 16 & 0xFF) / 255
        green = Double(value >> 8 & 0xFF) / 255
        blue = Double(value & 0xFF) / 255
    }

    init(red: Double, green: Double, blue: Double) {
        self.red = red
        self.green = green
        self.blue = blue
    }

    init(hue: Double, saturation: Double, lightness: Double) {
        let reach = saturation * min(lightness, 1 - lightness)
        func channel(_ offset: Double) -> Double {
            let k = (offset + hue / 30).truncatingRemainder(dividingBy: 12)
            return lightness - reach * max(-1, min(k - 3, 9 - k, 1))
        }
        self.init(red: channel(0), green: channel(8), blue: channel(4))
    }

    var hsl: (hue: Double, saturation: Double, lightness: Double) {
        let high = max(red, green, blue), low = min(red, green, blue), spread = high - low
        let lightness = (high + low) / 2
        guard spread > 0 else { return (0, 0, lightness) }
        let saturation = spread / (1 - abs(2 * lightness - 1))
        let sector = switch high {
        case red: ((green - blue) / spread).truncatingRemainder(dividingBy: 6)
        case green: (blue - red) / spread + 2
        default: (red - green) / spread + 4
        }
        return ((sector * 60 + 360).truncatingRemainder(dividingBy: 360), saturation, lightness)
    }

    var perceivedLightness: Double { red * 0.2126 + green * 0.7152 + blue * 0.0722 }
}

/// The colours of one label pill, worked out the way github.com does it.
public struct LabelColors: Equatable, Sendable {
    public let background: RGB
    public let backgroundOpacity: Double
    public let foreground: RGB
    public let border: RGB
    public let borderOpacity: Double

    public init(_ color: RGB, dark: Bool) {
        let perceived = color.perceivedLightness
        let (hue, saturation, lightness) = color.hsl
        background = color
        if dark {
            let lift = max(0, 0.6 - perceived)
            let bright = RGB(hue: hue, saturation: saturation, lightness: min(1, lightness + lift))
            backgroundOpacity = 0.18
            foreground = bright
            border = bright
            borderOpacity = 0.3
        } else {
            let ink: Double = perceived < 0.453 ? 1 : 0
            backgroundOpacity = 1
            foreground = RGB(red: ink, green: ink, blue: ink)
            border = RGB(hue: hue, saturation: saturation, lightness: max(0, lightness - 0.25))
            borderOpacity = max(0, min((perceived - 0.96) * 100, 1))
        }
    }
}

/// GitHub's own label colours, strong ones first and a soft partner for each.
public enum LabelPalette {
    public struct Swatch: Identifiable, Equatable, Sendable {
        public let hex: String
        public let name: String
        public var id: String { hex }
    }

    public static let swatches: [Swatch] = [
        Swatch(hex: "d73a4a", name: "Red"),
        Swatch(hex: "d93f0b", name: "Orange"),
        Swatch(hex: "fbca04", name: "Yellow"),
        Swatch(hex: "0e8a16", name: "Green"),
        Swatch(hex: "008672", name: "Teal"),
        Swatch(hex: "1d76db", name: "Blue"),
        Swatch(hex: "5319e7", name: "Purple"),
        Swatch(hex: "d876e3", name: "Pink"),
        Swatch(hex: "e99695", name: "Soft red"),
        Swatch(hex: "f9d0c4", name: "Peach"),
        Swatch(hex: "fef2c0", name: "Cream"),
        Swatch(hex: "c2e0c6", name: "Mint"),
        Swatch(hex: "a2eeef", name: "Aqua"),
        Swatch(hex: "c5def5", name: "Sky"),
        Swatch(hex: "d4c5f9", name: "Lavender"),
        Swatch(hex: "cfd3d7", name: "Grey"),
    ]

    /// Spreads new tags across the wheel instead of handing out neighbours.
    private static let pickOrder = [5, 3, 1, 6, 2, 7, 4, 0, 12, 14, 11, 8, 13, 9, 10, 15]

    /// The least used colour, so new tags stay easy to tell apart.
    public static func pick(avoiding used: [String]) -> String {
        let counts = Dictionary(used.map { ($0.lowercased(), 1) }, uniquingKeysWith: +)
        let order = pickOrder.map { swatches[$0].hex }
        return order.enumerated().min {
            (counts[$0.element, default: 0], $0.offset) < (counts[$1.element, default: 0], $1.offset)
        }!.element
    }
}
