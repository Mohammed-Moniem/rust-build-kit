# Upstream packages and notices

The inventory records the upstream URL, SHA-256, component version and platform for each tool archive. Original archives retain their upstream license and third-party notice files. Additional upstream notices for the WebAssembly tools, nextest and WiX are in [licenses](../licenses). The open-source snapshots retain the license files at their respective Git revisions. Each registry crate retains its original contents and notices.

| Distribution | Source or publisher terms |
| --- | --- |
| Rust, Cargo, standard library, formatter and Clippy | [Rust distribution and licensing](https://www.rust-lang.org/policies/licenses) |
| Rust Analyzer | [Rust Analyzer](https://github.com/rust-lang/rust-analyzer) |
| XZ Utils | [Publisher and licensing](https://tukaani.org/xz/), [corresponding source archive](../payload/xz/xz-5.8.4.tar.gz) |
| MinGit for Windows | [Distributor and package sources](https://gitforwindows.org/), [pinned source release](https://github.com/git-for-windows/git/tree/v2.56.1.windows.2) |
| Node.js | [Node.js licenses](https://github.com/nodejs/node/blob/v24.21.0/LICENSE) |
| CMake | [Kitware CMake licensing](https://cmake.org/licensing/) |
| WebAssembly tools | [wasm-bindgen](https://github.com/wasm-bindgen/wasm-bindgen), [Trunk](https://github.com/trunk-rs/trunk), [Binaryen](https://github.com/WebAssembly/binaryen) |
| nextest | [cargo-nextest](https://github.com/nextest-rs/nextest) |
| WiX and .NET Runtime | [WiX 5.0.2](https://www.nuget.org/packages/wix/5.0.2), [.NET Windows distribution notices](https://github.com/dotnet/core/blob/main/license-information-windows.md) |
| Native SDKs and VC++ CRT | [Microsoft redistribution terms](https://learn.microsoft.com/en-us/cpp/windows/redistributing-visual-cpp-files?view=msvc-170), [Apple Xcode agreement](https://www.apple.com/legal/sla/docs/xcode.pdf) |

The repository contains upstream Node archives with the associated LICENSE. If your internal package omits licensing files, keep the original notice with redistributed binaries and have your package owner review that package.

The native wasm-bindgen Windows x86 and ARM64 binaries, x86 Trunk and x86 wasm-opt were built from locked upstream inputs. The repository contains the ZIPs, checksums and their [build recipe](../.github/workflows/windows-web-tools.yml). The [GitHub build](https://github.com/Mohammed-Moniem/rust-build-kit/actions/runs/47061974149) records the compilation.
