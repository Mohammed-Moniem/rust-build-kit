# Choosing a Rust version and reading the manuals

The kit installs each release below `.kit/<version>/<platform>`. Start a new terminal before switching versions. The standard profile carries the companion tools. The older compatibility profile carries Rust components only.

| Task | Windows Command Prompt | Apple Silicon terminal |
| --- | --- | --- |
| Install the standard kit | `call install-windows.cmd` | `bash install-mac.sh` |
| Activate the standard kit | `call activate-windows.cmd` | `source ./activate-mac.sh` |
| Install Rust 1.86.0 separately (x64 Windows example) | `call install-windows.cmd win-x64 1.86.0` | `bash install-mac.sh 1.86.0` |
| Activate Rust 1.86.0 | `call activate-windows.cmd win-x64 1.86.0` | `source ./activate-mac.sh 1.86.0` |

Use `win-arm64` or `win-x86` when appropriate. Check `rustc -vV` and `cargo --version` to see the selected compiler host and Cargo version. The Rust release number pins the component set. Individual tools have their own version numbering.

The offline HTML manuals are in the rust-docs archive under [payload/rust](../payload/rust) for 1.99.1 and [versions/1.86.0/payload/rust](../versions/1.86.0/payload/rust) for 1.86.0. Extract the archive into a short writable directory, then open `rust-docs/share/doc/rust/html/book/index.html` under its top-level folder in a browser. The sibling `cargo/`, `std/` and `rustc/` directories contain the Cargo guide, standard library and compiler reference. These HTML files are readable on Windows and macOS.

## Add another exact release

On an internet-connected preparation machine with Python 3.11+ and curl, run the following from the repository root. Replace 1.98.0 with the exact stable version needed by your project.

```sh
python3 scripts/prepare-rust.py 1.98.0 versions/1.98.0
python3 scripts/make-plans.py versions/1.98.0
```

The preparer validates the upstream manifest and component hashes. It records unavailable components in `unavailable.json` because historical platform coverage varies. Inspect the new inventory, pass it through intake, and commit the new version directory to main. The native installers accept the version as shown above. Preparing another release requires network access. Installing a prepared release reads the repository locally. [Rust standalone distributions](https://forge.rust-lang.org/infra/other-installation-methods.html)
