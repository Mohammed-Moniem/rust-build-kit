# Packages for company review

The separate intake inventory identifies upstream source archives for the reported GPU, archive, and C build dependencies. Submit the relevant archives and digests to your software intake process. An approval applies to the version and dependency graph your reviewers approve. The installed toolchain and offline sample use their own lock file.

The report specified the wgpu 30 series. Use the application's Cargo.lock to select the exact patch versions. For a complete transitive inventory, generate it from the approved workspace and its lock file inside the company environment. Reviewers should check GPU backends, naga and its feature selection, bit-vec 0.9.1, tar 0.4.46, and cc 1.11.3. The default offline C build uses cc 1.11.2.

The [graphics intake lockfile](graphics/Cargo.lock) resolves 165 registry packages for wgpu 30.0.2 with both Vello 0.11.0 and 0.12.0. Each archive is in the kit. These two Vello versions are examples for review. Compare your app’s lockfile before choosing one.
