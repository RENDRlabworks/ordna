import ByheartCore
import SwiftUI

public extension View {
    /// Shared base for every screen: canvas, Geist, blue links and a hairline under the title bar.
    func primerScreen() -> some View {
        frame(maxWidth: .infinity, maxHeight: .infinity)
            .overlay(alignment: .top) { Hairline() }
            .background(Primer.canvas)
            .font(.geist(16))
            .foregroundStyle(Primer.text)
            .tint(Primer.accent)
            .navigationBarTitleDisplayMode(.inline)
    }

    /// A 1px bordered container with 6px corners.
    func primerBox(fill: Color = Primer.canvas, border: Color = Primer.border, width: CGFloat = 1) -> some View {
        let shape = RoundedRectangle(cornerRadius: Primer.radius, style: .circular)
        return background(fill)
            .clipShape(shape)
            .overlay { shape.strokeBorder(border, lineWidth: width) }
    }

    /// Taps on the padding call `focus`. Taps on the text itself are left alone, so the cursor lands where tapped.
    func primerField(isFocused: Bool, focus: @escaping () -> Void) -> some View {
        padding(.horizontal, 12)
            .padding(.vertical, 10)
            .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
            .background { Color.clear.contentShape(Rectangle()).onTapGesture(perform: focus) }
            .primerBox(border: isFocused ? Primer.accentFill : Primer.border, width: isFocused ? 2 : 1)
    }
}

public struct Hairline: View {
    public init() {}

    public var body: some View {
        Primer.border.frame(height: 1).accessibilityHidden(true)
    }
}

public struct PrimerButtonStyle: ButtonStyle {
    public enum Kind { case standard, primary, danger, dangerPrimary }

    let kind: Kind
    let fillsWidth: Bool

    public init(_ kind: Kind = .standard, fillsWidth: Bool = false) {
        self.kind = kind
        self.fillsWidth = fillsWidth
    }

    public func makeBody(configuration: Configuration) -> some View {
        ButtonBody(configuration: configuration, kind: kind, fillsWidth: fillsWidth)
    }

    private struct ButtonBody: View {
        @Environment(\.isEnabled) private var isEnabled
        let configuration: ButtonStyleConfiguration
        let kind: Kind
        let fillsWidth: Bool

        var body: some View {
            configuration.label
                .font(.geist(15, .medium))
                .foregroundStyle(ink)
                .padding(.horizontal, 12)
                .padding(.vertical, 8)
                .frame(maxWidth: fillsWidth ? .infinity : nil, minHeight: 44)
                .primerBox(fill: fill, border: isFilled ? .clear : Primer.border)
                .opacity(isFilled && configuration.isPressed ? 0.85 : 1)
                .contentShape(Rectangle())
        }

        private var isFilled: Bool { isEnabled && (kind == .primary || kind == .dangerPrimary) }

        private var ink: Color {
            guard isEnabled else { return Primer.textDisabled }
            return switch kind {
            case .standard: Primer.text
            case .danger: Primer.danger
            case .primary, .dangerPrimary: .white
            }
        }

        private var fill: Color {
            guard isEnabled else { return Primer.control }
            return switch kind {
            case .primary: Primer.accentFill
            case .dangerPrimary: Primer.dangerFill
            case .standard, .danger: configuration.isPressed ? Primer.controlPressed : Primer.control
            }
        }
    }
}

/// List rows tint while pressed instead of fading.
public struct RowButtonStyle: ButtonStyle {
    public init() {}

    public func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .frame(maxWidth: .infinity, alignment: .leading)
            .contentShape(Rectangle())
            .background(configuration.isPressed ? Primer.canvasSubtle : .clear)
    }
}

public extension ButtonStyle where Self == RowButtonStyle {
    static var row: RowButtonStyle { RowButtonStyle() }
}

/// A title bar item without the glass capsule newer iOS versions add, to keep the bar flat.
public struct FlatToolbarItem<Content: View>: ToolbarContent {
    let placement: ToolbarItemPlacement
    let content: Content

    public init(_ placement: ToolbarItemPlacement, @ViewBuilder content: () -> Content) {
        self.placement = placement
        self.content = content()
    }

    public var body: some ToolbarContent {
        if #available(iOS 26.0, *) {
            ToolbarItem(placement: placement) { content }.sharedBackgroundVisibility(.hidden)
        } else {
            ToolbarItem(placement: placement) { content }
        }
    }
}

public extension View {
    /// Swaps the glass back button of iOS 26 for a plain blue chevron. Older versions already draw one.
    @ViewBuilder
    func flatBackButton() -> some View {
        if #available(iOS 26.0, *) {
            navigationBarBackButtonHidden().toolbar { FlatToolbarItem(.topBarLeading) { BackButton() } }
        } else {
            self
        }
    }

    /// Goes on the first screen of a stack that uses `flatBackButton`.
    @ViewBuilder
    func keepsSwipeBack() -> some View {
        if #available(iOS 26.0, *) {
            background { SwipeBack().accessibilityHidden(true) }
        } else {
            self
        }
    }
}

/// UIKit stops swiping back once its own back button is hidden. This decides instead of UIKit,
/// and allows the swipe on every screen but the first.
@available(iOS 26.0, *)
private struct SwipeBack: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> Controller { Controller() }
    func updateUIViewController(_ controller: Controller, context: Context) {}

    final class Controller: UIViewController, UIGestureRecognizerDelegate {
        override func viewDidAppear(_ animated: Bool) {
            super.viewDidAppear(animated)
            navigationController?.interactivePopGestureRecognizer?.delegate = self
            navigationController?.interactiveContentPopGestureRecognizer?.delegate = self
        }

        func gestureRecognizerShouldBegin(_ gesture: UIGestureRecognizer) -> Bool {
            guard let stack = navigationController, stack.viewControllers.count > 1, stack.transitionCoordinator == nil else {
                return false
            }
            guard let drag = gesture as? UIPanGestureRecognizer else { return true }
            let speed = drag.velocity(in: drag.view)
            return speed.x > abs(speed.y)
        }
    }
}

private struct BackButton: View {
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        Button { dismiss() } label: { Label("Back", systemImage: "chevron.left") }
    }
}

public extension SearchQuery {
    /// `text` with a soft yellow background behind every match.
    func highlighted(_ text: String, ink: Color? = nil) -> AttributedString {
        segments(in: text).reduce(into: AttributedString()) { result, segment in
            var piece = AttributedString(segment.text)
            if segment.isMatch {
                piece.backgroundColor = Primer.highlight
                piece.foregroundColor = ink
            }
            result += piece
        }
    }
}

/// A tag drawn like a GitHub issue label.
public struct TagPill: View {
    @Environment(\.colorScheme) private var scheme
    let name: String
    let hex: String
    let query: SearchQuery
    let isRemovable: Bool

    public init(_ name: String, hex: String, query: SearchQuery = SearchQuery(""), isRemovable: Bool = false) {
        self.name = name
        self.hex = hex
        self.query = query
        self.isRemovable = isRemovable
    }

    public var body: some View {
        let style = LabelColors(RGB(hex: hex) ?? Self.fallback, dark: scheme == .dark)
        HStack(spacing: 4) {
            Text(query.highlighted(name, ink: Primer.text)).lineLimit(1)
            if isRemovable {
                Image(systemName: "xmark").imageScale(.small).accessibilityHidden(true)
            }
        }
        .font(.geist(12, .medium))
        .foregroundStyle(Color(style.foreground))
        .padding(.horizontal, 8)
        .padding(.vertical, 3)
        .background(Color(style.background).opacity(style.backgroundOpacity), in: Capsule())
        .overlay { Capsule().strokeBorder(Color(style.border).opacity(style.borderOpacity), lineWidth: 1) }
    }

    private static let fallback = RGB(hex: "cfd3d7")!
}

public extension Color {
    init(_ rgb: RGB) {
        self.init(.sRGB, red: rgb.red, green: rgb.green, blue: rgb.blue)
    }
}

/// A coloured notice, Primer's "flash".
public struct Notice<Content: View>: View {
    public enum Kind { case attention, danger, plain }

    let kind: Kind
    let symbol: String
    let content: Content

    public init(_ kind: Kind, symbol: String, @ViewBuilder content: () -> Content) {
        self.kind = kind
        self.symbol = symbol
        self.content = content()
    }

    public var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 8) {
            Image(systemName: symbol).foregroundStyle(tint).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 8) { content }
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .font(.geist(14))
        .padding(12)
        .primerBox(fill: fill, border: border)
    }

    private var tint: Color {
        switch kind {
        case .attention: Primer.attention
        case .danger: Primer.danger
        case .plain: Primer.textMuted
        }
    }

    private var fill: Color {
        switch kind {
        case .attention: Primer.attentionSoft
        case .danger: Primer.dangerSoft
        case .plain: Primer.canvasSubtle
        }
    }

    private var border: Color {
        switch kind {
        case .attention: Primer.attentionBorder
        case .danger: Primer.dangerBorder
        case .plain: Primer.border
        }
    }
}

/// Lays views out left to right and wraps to a new line when the row is full.
public struct FlowLayout: Layout {
    let spacing: CGFloat

    public init(spacing: CGFloat = 4) {
        self.spacing = spacing
    }

    public func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout Void) -> CGSize {
        arrange(subviews, width: proposal.width ?? .infinity).size
    }

    public func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout Void) {
        for (subview, frame) in zip(subviews, arrange(subviews, width: bounds.width).frames) {
            subview.place(
                at: CGPoint(x: bounds.minX + frame.minX, y: bounds.minY + frame.minY),
                proposal: ProposedViewSize(frame.size)
            )
        }
    }

    private func arrange(_ subviews: Subviews, width: CGFloat) -> (size: CGSize, frames: [CGRect]) {
        var frames: [CGRect] = []
        var origin = CGPoint.zero
        var rowHeight: CGFloat = 0
        var widest: CGFloat = 0
        for subview in subviews {
            var size = subview.sizeThatFits(.unspecified)
            if size.width > width { size = subview.sizeThatFits(ProposedViewSize(width: width, height: nil)) }
            if origin.x > 0, origin.x + size.width > width {
                origin = CGPoint(x: 0, y: origin.y + rowHeight + spacing)
                rowHeight = 0
            }
            frames.append(CGRect(origin: origin, size: size))
            origin.x += size.width + spacing
            rowHeight = max(rowHeight, size.height)
            widest = max(widest, frames[frames.count - 1].maxX)
        }
        return (CGSize(width: widest, height: origin.y + rowHeight), frames)
    }
}
