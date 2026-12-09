# Offline Rust build kit

Download the main branch, transfer it through your company's software intake process, and extract it to a writable folder. The repository contains real compilers, libraries, tools, crate archives and Git bundles. The installers read the local files directly. Start with Rust **1.99.1**. Rust **1.86.0** and **1.100.1** are separate profiles for compatibility and current-stable builds.

**Rust** is the language and compiler. **Cargo** builds a project described by its Cargo.toml. **Cargo.lock** identifies the exact external package versions the project uses. A native build also needs the operating system's linker and SDK.

## Get the kit

Open the repository and select **Code → Download ZIP**, then extract the entire ZIP. Or clone the branch on your connected preparation machine.

```
git clone --depth 1 --branch main https://github.com/Mohammed-Moniem/rust-build-kit.git
```

Keep the extracted directory structure. On Windows, a short path such as `C:\RustKit` helps avoid path-length limits. Allow space for the transfer, extraction, installed compiler, and application build outputs. The [tool inventory](inventory.json), [crate inventory](registry/inventory.json), [Git inventory](registry/git.json), and [flagged versions](review/inventory.json) list files and hashes for scanning.

## Offline speech recognition

The kit includes **Qwen3-ASR 1.7B and 0.6B** for CPU transcription. You can run the speech self-test directly after extraction. [Mac and Windows instructions, models and checksums](speech/README.md)

## Offline Cargo dependencies

The [dependency intake guide](docs/dependency-intake.md) covers the new document, graphics, font/PDF, cryptography and local AI libraries, their exact crate archives, and the optional FFmpeg and terminal helpers. Use your existing Cargo.lock to check a private app. The [security report](security/README.md) lists verification scope, known advisories and held versions.

## First build on Windows

1. Have IT provide the Windows C++ development environment. The requested versions are **MSVC 14.44** and **Windows SDK 10.0.26100**. Open the Visual Studio Developer Command Prompt for the target architecture, or the equivalent command prompt initialized by your company's kit. [Windows prerequisites](docs/native-tools.md)
2. Change directory to the extracted kit. Run these three commands in **Command Prompt**. The installer detects the processor and installs under the kit directory. Activation applies to the current prompt.

```bat
call install-windows.cmd
call activate-windows.cmd
node scripts\check.mjs
```

A successful check prints `Passed win-x64`, `Passed win-arm64`, or `Passed win-x86`. Use `where rustc` and `rustc --version` to confirm that the kit comes first. For x86 builds on a 64-bit Windows machine, start an x86 Developer Command Prompt and pass `win-x86` to both commands.

## First build on Apple Silicon

1. Have IT provide Xcode or Apple Command Line Tools with a working macOS SDK. Open Terminal and change directory to the extracted kit. [Mac prerequisites](docs/native-tools.md)
2. Run the installer, activate it in this terminal and run the check.

```sh
bash install-mac.sh
source ./activate-mac.sh
node scripts/check.mjs
```

The check compiles Rust with C, queries bundled SQLite, runs tests and Clippy, builds WebAssembly, runs the JavaScript bindings, builds with CMake, and produces a universal macOS library. The macOS host toolchain runs natively on Apple Silicon. The Intel standard library lets that host cross-build the Intel slice.

## Build your own project

From the kit directory, check your workspace root, the directory that contains its Cargo.lock. The command prints missing packages locally and sends nothing.

```sh
node scripts/workspace.mjs check "/path/to/your/workspace"
```

On Windows, use a path such as `"C:\work\your-project"`. When the required packages have passed your intake process and the check matches the lockfile, build or test the workspace.

```sh
node scripts/workspace.mjs build "/path/to/your/workspace" --release
node scripts/workspace.mjs test "/path/to/your/workspace"
```

The helper extracts the matching crates, restores pinned Git revisions locally and runs Cargo with a frozen lockfile. Git is provided by the included MinGit on Windows and Apple’s developer tools on macOS. The helper restores the binary assets used by both pinned egui checkouts. Package build scripts can have their own system or network requirements. The complete set for a private app depends on its lockfile, platform, native libraries, feature selection, and build scripts. [Project integration and missing dependencies](docs/projects.md)

## What's in main

| Component | Versions and coverage |
| --- | --- |
| Rust, Cargo, rustfmt, Clippy, rust-analyzer | 1.99.1 and 1.86.0 host toolchains for Apple Silicon and Windows x64, ARM64 and x86. 1.100.1 hosts on Apple Silicon and 64-bit Windows and includes the Windows x86 cross-target |
| Rust library source and targets | Matching rust-src, native standard libraries, wasm32-unknown-unknown, Intel macOS cross-target and Windows MSVC target libraries |
| Offline learning | The official Rust Book, Cargo Book, standard-library reference and compiler manuals in the rust-docs archives |
| CMake | 3.31.10 for Apple Silicon, Windows x64, ARM64 and x86 |
| Node.js | 24.21.0 on Apple Silicon, Windows x64 and ARM64, plus 22.23.5 for 32-bit Windows. Official archives retain their license files |
| Web tooling | Native wasm-bindgen CLI 0.2.129, Trunk 0.22.2 and Binaryen 133 wasm-opt on Apple Silicon, Windows x64, ARM64 and x86. The included Windows binaries cover each architecture |
| Windows archive extraction | XZ Utils 5.8.4 with its publisher checksum and source archive for x64 and x86 setup. Windows ARM64 uses its native tar decoder |
| Offline Git dependencies | MinGit 2.56.1.2 for Windows x86, x64 and ARM64 with matching upstream hashes. Apple developer tools provide Git on macOS |
| Tests | cargo-nextest 0.9.150 on all four platforms, vendored offline C/Rust/WebAssembly sample, and CMake and MSI checks |
| Installer building | WiX 5.0.2 and portable .NET Runtime 10.0.15 for Windows x64, ARM64 and x86. The kit's wix.cmd starts the included CLI |
| Public projects | Offline Git bundles cover 23 exact revisions of craft-libs, egui, winit and winprint.rs, including all 16 [Word and PDF editor pins](checks/editor-pins.txt). |
| Intake archives | Registry packages collected from four upstream lockfiles, a prepared winit lockfile, the bundled-SQLite sample, a pinned wgpu/Vello graph and the additional dependency profiles, with SHA-256 digests |

[Platform and project requirement coverage](docs/coverage.md) · [Versions and offline manuals](docs/versions.md) · [Upstream licenses](docs/licenses.md) · [Native verification runs](https://github.com/Mohammed-Moniem/rust-build-kit/actions/workflows/verify.yml)
