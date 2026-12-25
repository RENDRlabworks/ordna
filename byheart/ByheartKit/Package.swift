// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "ByheartKit",
    platforms: [.iOS(.v18)],
    products: [
        .library(name: "ByheartKit", targets: ["ByheartKit", "ByheartCore"]),
    ],
    targets: [
        // Search, colours, backup files and share parsing. Foundation only.
        .target(name: "ByheartCore"),
        // SwiftData store, theme and the views the app and share extension both use.
        .target(name: "ByheartKit", dependencies: ["ByheartCore"], resources: [.process("Resources")]),
        .testTarget(name: "ByheartCoreTests", dependencies: ["ByheartCore"]),
        .testTarget(name: "ByheartKitTests", dependencies: ["ByheartKit"]),
    ]
)
