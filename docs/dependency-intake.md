# Offline dependency intake

After installing and activating the kit, run the commands below from the repository root. The first command compares your application's Cargo.lock against the bundled archives. The second materializes them locally and uses Cargo's frozen build mode.

```sh
node scripts/workspace.mjs check "/path/to/app"
node scripts/workspace.mjs build "/path/to/app" --release
```

In Windows Command Prompt, use your local path, for example `node scripts\workspace.mjs check "C:\Projects\app"`. To try a small working example on either platform, run `node scripts/workspace.mjs test registry/profiles/document`. The archives, compiler, helper binaries and checksums are ordinary files on the main branch. A company deployment can scan and transfer the complete branch ZIP.

## Dependency coverage

The [exact-version list](../registry/profiles/versions.json) identifies 91 direct crate/version pairs. Each pair has its own dependency resolution in the [compatibility lockfiles archive](../registry/locks/intake-versions.tar.gz). The [registry inventory](../registry/inventory.json) gives each compressed crate's path, upstream URL, size and SHA-256. The [security snapshot](../security/crate-advisories.json) identifies known advisories, including affected historical versions retained for source review.

| Area | Bundled coverage |
| --- | --- |
| Documents, path operations and CLI completion | imbl 7.0.2, archery 1.2.3, imbl-sized-chunks 0.2.0, rand_xoshiro 0.7.0, wide 0.7.33, safe_arch 0.7.4, deunicode 1.6.2, both linesweeper versions, both clap_complete versions and the three bit-vec pins. [Document profile](../registry/profiles/document) |
| Cryptography, TLS and roots | crypto-bigint 0.5.5, 0.7.10 and 0.7.11, the listed AES-GCM and ChaCha20-Poly1305 versions, rustls-webpki 0.102.8 and 0.103.17, and all three webpki-root-certs pins. The 0.13 and 0.14 series of p256 and p384 are represented by exact stable releases. The tested profile uses the 0.14 curves, crypto-bigint 0.7.11, rustls-webpki 0.103.17 and webpki-root-certs 1.0.12. [Cryptography profile](../registry/profiles/cryptography) |
| Font and PDF processing | All listed read-fonts, skrifa, write-fonts and hayro-jbig2 releases. The profile compiles a specific combination and checks rejection of invalid font data. [Font/PDF profile](../registry/profiles/fonts-pdf) |
| GPU rendering | Published stable 29.x and 30.0.0–30.0.2 releases of wgpu, wgpu-core, wgpu-hal, wgpu-types and naga. Vello 0.11.0, vello_encoding, vello_shaders and futures-intrusive 0.5.0 have their full locked registry dependencies. The sample compiles the graphics libraries and runs a CPU-side check. Driver and real-rendering acceptance belongs on the deployment machine. [GPU profile](../registry/profiles/gpu) |
| Tokenization and tensors | tokenizers 0.23.2, safetensors 0.8.0 and gemm 0.19.0 with gemm-common, gemm-c32, gemm-c64, gemm-f16, gemm-f32 and gemm-f64. The CPU tensor profile uses Candle 0.11.1, which permits a patched ZIP dependency. [Local AI profile](../registry/profiles/local-ai) · [CPU tensor profile](../registry/profiles/cpu-inference) |
| Upstream speech and synthesis dependencies | The 233 public registry versions reachable from the direct external dependencies of FilmCraft’s speech, TTS and TTS-text modules at revision `98d72eb35e57040d51dccc17f6143d3745675f11`. This also preserves the upstream Candle 0.9.2 and safetensors 0.7.0 pins for compatibility review. [Audio inventory](../registry/locks/filmcraft-audio-intake.json) · [Pinned public upstream lockfile](https://github.com/storytold/filmcraft/blob/98d72eb35e57040d51dccc17f6143d3745675f11/Cargo.lock) |
| Archive and constant-time utilities | Original tar 0.4.46 and constant_time_eq 0.4.2 sources. If a private project patches these names to local shim directories, it needs those exact directories from its checkout. Changing a security-sensitive shim requires the application's own API and compatibility tests. |

Versions described as allowed, missing or quarantined in a corporate registry are organization-specific. Public checksums and advisory results support software intake. They cannot establish the destination organization's approval. Features and exact dependency versions in a private lockfile can differ from these public resolutions.

For workspaces containing gemm-f16 0.19.0, the kit builds that crate at optimization level 2 in development and test builds. This lets the Windows ARM64 compiler inline the half-precision assembly into kernels with the correct target features. The crate still detects the processor's features at runtime. The CPU inference profile checks an actual half-precision matrix multiplication.

## Native build and distribution components

| Requirement | Where to find it |
| --- | --- |
| Pinned editor Git dependencies | The kit covers 17 craft-libs revisions, two egui revisions, three winprint.rs revisions and one winit revision. [Git inventory](../registry/git.json) · [Restore instructions](projects.md) |
| Rust 1.99.1 sources and Intel Mac standard library | The standard kit includes rust-src, x86_64-apple-darwin and wasm32 for the Apple Silicon host. [Compiler profiles](versions.md) |
| Formatter, Clippy, rust-analyzer, CMake, wasm-opt, wasm-bindgen, nextest, Node | Platform archives, install scripts and hashes are included. CMake is 3.31.10, wasm-bindgen is 0.2.129, Binaryen is 133 and 64-bit Node is 24.21.0. [Tool inventory](../inventory.json) |
| Windows video and terminal helpers | The optional FFmpeg file-conversion CLI comes with signed source and a build recipe. node-pty 1.1.0 includes Microsoft's published native modules for Windows x64/ARM64 and the kit's x86 build from those sources. WinPTY and ConPTY are bundled for each Windows architecture. [Helper instructions](../helpers/README.md) |
| Signing, notarization and private registry trust | Apple Developer ID and Team ID, notarization access, Windows signing and renewal of a private CA must come from their owners. The organization retains its signing identities, private CA keys and registry credentials. [Native prerequisites](native-tools.md) |
