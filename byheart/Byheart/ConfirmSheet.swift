import ByheartKit
import SwiftUI

/// A short "are you sure" sheet. Used in place of the system alert, which cannot show Geist.
struct ConfirmSheet: View {
    let title: String
    let message: String
    let action: String
    let onConfirm: () -> Void

    @Environment(\.dismiss) private var dismiss
    @State private var height: CGFloat = 220

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            VStack(alignment: .leading, spacing: 4) {
                Text(title).font(.geist(17, .semibold))
                Text(message).font(.geist(15)).foregroundStyle(Primer.textMuted)
            }
            VStack(spacing: 8) {
                Button(action) {
                    dismiss()
                    onConfirm()
                }
                .buttonStyle(PrimerButtonStyle(.dangerPrimary, fillsWidth: true))
                .accessibilityIdentifier("confirm")
                Button("Cancel") { dismiss() }.buttonStyle(PrimerButtonStyle(fillsWidth: true))
            }
        }
        .fixedSize(horizontal: false, vertical: true)
        .padding(.horizontal, 16)
        .padding(.top, 24)
        .padding(.bottom, 8)
        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { height = $0 }
        .foregroundStyle(Primer.text)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .presentationDetents([.height(height)])
        .presentationBackground(Primer.canvas)
    }
}
