# Requirements from the four photographs

| Reported need | How the kit addresses it |
| --- | --- |
| M1, W5, F5 — library source and WebAssembly | Matching official 1.99.1 source and wasm32 standard library. Activation exports RUST_SRC_PATH. The internal handover ZIP has a different container and digest. Projects that hardcode its location should point at the installed library directory. |
| M2 — Intel Mac and universal builds | Apple Silicon host tooling plus matching Intel target and universal-library build check. |
| M3, W3, F6 — formatting, linting and editor support | rustfmt, Clippy, rust-analyzer and Cargo integration on each host. |
| M4, W4 — native speech build tools | CMake 3.31.10 and a working C build example. |
| M5 — speech on macOS | The application must add a macOS path to its Windows-only build script, select CPU or Metal flags supported by its actual transcription library and exercise dictation on hardware. Installing CMake supplies the build tool. |
| M6, W9, W10, F7 — signing | Apple Developer ID, Team ID, notarization access, Windows Authenticode and Ed25519 catalogue signing remain with their respective organizational owners. |
| M7, W6 — web tooling | Native wasm-bindgen 0.2.129, Trunk 0.22.2 and Binaryen 133 wasm-opt on all four architectures. The [supplemental build](https://github.com/Mohammed-Moniem/rust-build-kit/actions/runs/47061974149) compiled missing Windows variants from pinned upstream source. |
| M8 — test runner | cargo-nextest 0.9.150 plus Cargo's standard test runner. |
| M9 — repeatable Mac setup | Offline user-directory installer, matching hashes and platform checks. IT supplies local deployment and Xcode details. |
| W1, W7 — compiler, resource compiler and CRT | Rust and Cargo bundled. Microsoft's MSVC 14.44, SDK 26100 and CRT are separate prerequisites with a layout recipe and official links. |
| W2, W12 — obsolete PATH and constrained machines | Command Prompt installer and session-local PATH activation. Standard installation requires writable disk, Windows tar and certutil. It uses no Python, PowerShell, machine PATH changes or administrator privilege. |
| W8 — Node licensing | Official Node platform packages retain their upstream licenses. The missing notice in a separate internal package still needs its own review. |
| W11 — standalone Windows installer | Portable .NET and WiX 5.0.2 plus a buildable MSI sample. |
| W13 — private registry and CA | User-specific registry credentials and trust configuration come from IT. The expiration shown in the report should be confirmed against the live certificate with its owner. |
| F1, F3 — GPU dependency graph | Intake includes wgpu 30, core, HAL, types, naga and bit-vec 0.9.1. A 165-package Vello/wgpu intake graph includes both Vello 0.11.0 and 0.12.0. If approval is declined, maintainers can select an approved glow/OpenGL backend and implement the application's CPU drawing path. |
| F2 — Git-only dependencies | Exact public egui, winit and three craft-libs revisions with Git commit IDs. Separate upstream locks also pin two winprint.rs revisions. |
| F4 — Unix archive dependency | tar 0.4.46 available for scanning. If declined, use the organization's reviewed tar shim and test updater behavior in the private app. |
| Native helpers and SQLite | The Windows-only pin helper requires Windows. Test capture, PTY and telemetry on their intended systems. The kit's C/Rust fixture exercises cc 1.11.2. Bundled SQLite requires the platform C compiler. |
| Standalone engines and UI forks | Build through the application's approved workspace root when it supplies the intended lockfile and patches. Standalone locks can select different graphics dependencies or Linux-only crossfont. The project lockfile coverage check reports exact gaps. |
| Application manifests | Declaring the supported rust-version and app-local source paths belongs in the corresponding private workspaces. |

The photographs report dependency-fetch results on a company Mac. The native checks in this repository build small independent programs. Only the company's own test run can establish whether the private applications compile, run, and pass distribution signing.
