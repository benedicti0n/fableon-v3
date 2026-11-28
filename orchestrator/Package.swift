// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "Fablion",
    platforms: [.macOS(.v14)],
    products: [
        .library(name: "FablionCore", targets: ["FablionCore"]),
        .executable(name: "fablion", targets: ["fablion"]),
    ],
    dependencies: [
        .package(url: "https://github.com/apple/swift-argument-parser.git", from: "1.3.0"),
    ],
    targets: [
        .target(name: "FablionCore"),
        .executableTarget(
            name: "fablion",
            dependencies: ["FablionCore", .product(name: "ArgumentParser", package: "swift-argument-parser")]
        ),
        // Command Line Tools ships Swift Testing outside the default search paths; Xcode toolchains
        // provide it automatically (remove these unsafe flags if the paths do not exist).
        .testTarget(
            name: "FablionCoreTests",
            dependencies: ["FablionCore"],
            swiftSettings: [.unsafeFlags([
                "-F/Library/Developer/CommandLineTools/Library/Developer/Frameworks",
                "-I/Library/Developer/CommandLineTools/Library/Developer/Frameworks/Testing.framework/Versions/A/Modules",
                "-plugin-path", "/Library/Developer/CommandLineTools/usr/lib/swift/host/plugins/testing",
            ])],
            linkerSettings: [
                .unsafeFlags([
                    "-Xlinker", "-F", "-Xlinker", "/Library/Developer/CommandLineTools/Library/Developer/Frameworks",
                    "-Xlinker", "-rpath", "-Xlinker", "/Library/Developer/CommandLineTools/Library/Developer/Frameworks",
                    "-Xlinker", "-rpath", "-Xlinker", "/Library/Developer/CommandLineTools/Library/Developer/usr/lib",
                ]),
                .linkedFramework("Testing"),
            ]
        ),
    ],
    swiftLanguageModes: [.v5]
)
