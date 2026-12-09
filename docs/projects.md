# Integrating a private application

## Compare the exact lockfile first

`node scripts/workspace.mjs check <workspace>` reads the project's Cargo.lock, compares each crates.io package by name, version and SHA-256, and compares Git dependencies by repository URL and full commit. Local path dependencies come from the application checkout. The command reports missing or different entries without contacting any registry. Alternate registry identities need the company's existing Cargo configuration.

Use `fetch` to prepare matching dependencies without compiling the application. Use `build` or `test` to compile with the prepared crates and a frozen lockfile. Git bundles are restored locally and Git is restricted to file transport while populating a separate Cargo home. The helper materializes the verified Git LFS files for any matching egui checkout before the build. You can pass build options after the workspace path, for example `--release --target wasm32-unknown-unknown`.

A match covers the external package records in that lockfile. Local SDKs, external C/C++ libraries, build-script downloads, npm packages, model files, private path dependencies, signing and end-to-end application behavior require their own verification. Use the approved root lockfile for projects whose nested workspaces select a different dependency graph.

## Git source snapshots

| Public dependency | Revisions in the kit |
| --- | --- |
| storytold/craft-libs | 17, including the Word revision `93dac78c` and all 13 additional PDF revisions |
| storytold/egui | `6d518fc7` and PDF revision `725a39fc` |
| storytold/winprint.rs | `417ac3c4`, `5f80b9ba` and PDF revision `64e7afd4` |
| storytold/winit | `a517b384` |

The [Word and PDF revision list](../checks/editor-pins.txt) gives the repository, full commit ID, editor and number of crate records reported for each of the 16 additions. The [Git bundle inventory](../registry/git.json) lists all 23 supported revisions and their archive checksums. Every listed revision can be restored from the main branch on a disconnected machine.

The winit repository at this revision has no upstream root Cargo.lock. The kit includes a separately labeled prepared lockfile with 236 package records, including crossfont 0.8.1. The four other original public locks are preserved byte-for-byte.

For a plain source tree, choose a new destination and run the restore helper. It uses a [source archive](../payload/source) when available and otherwise checks out the exact commit from the local bundle. Both egui revisions include the same 260 Git LFS files. Their contents are restored from the kit and checked against upstream SHA-256 values.

```sh
node scripts/restore-source.mjs egui 725a39fc "/path/to/new/egui"
```

For a project with a Cargo.lock, keep each dependency's original revision and use the workspace helper. Upgrading the kit creates a new local mirror automatically when a bundle changes.

To test the 16 additions after activating the kit, run `node scripts/check-editor-pins.mjs`. The test builds one library from each revision, including `craft-winprint-gdi` at the PDF printing revision. The separate upstream `winprint` crate's default PDFium feature downloads a native library during a Windows build.

## Add dependencies found only in your private app

On a company-approved connected preparation machine, check out the exact private revision with its Cargo.lock and existing registry configuration. From its workspace root, run:

```sh
cargo vendor --locked --respect-source-config --versioned-dirs vendor
```

Cargo prints source replacement settings for this specific dependency graph. Incorporate them into the project's local Cargo configuration and transfer the vendor directory through your internal channel. On the destination machine, run `cargo build --frozen` and `cargo test --frozen` in that workspace. For WebAssembly plugins use the target and bindgen version required by the project. The kit's standard wasm target uses the precompiled library. Projects that rebuild std have additional compiler-mode and rust-src requirements.

## Source changes identified in the report

A Mac speech build needs application changes where the private build script rejects macOS. Native speech backends may require their own models and libraries. A glow or CPU renderer requires code and feature changes where the app currently requires wgpu or Vello. A Unix archive fallback needs updater tests. Supply the original app's native libraries and assets through the app's own intake process. The included samples exercise the compiler and build tools independently.

To expand this kit's registry archive on a connected preparation machine, run `python3 scripts/extend-registry.py "/path/to/Cargo.lock"`. Python 3.11+ and curl are preparation dependencies. The command uses the lockfile's exact public crates.io names, versions and SHA-256 values. It writes only public package records and archives into the kit. Keep the application's lockfile on the company machine. Private registries and additional Git revisions need their original, approved sources.

The [dependency intake guide](dependency-intake.md) explains the additional pinned profiles. `check` reports both coverage and known security advisories. `fetch`, `build` and `test` stop before materializing crates when the lockfile selects an archive affected by a known vulnerability or memory-safety advisory in the bundled snapshot. Reviewers can inspect the original archived sources by their inventory paths.
