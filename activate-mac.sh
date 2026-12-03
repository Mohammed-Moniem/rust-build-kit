# Source from bash or zsh in a native terminal.
if [ -n "${ZSH_VERSION:-}" ]; then
  _kit_script="${(%):-%x}"
else
  _kit_script="${BASH_SOURCE[0]}"
fi
_kit_root="$(cd "$(dirname "$_kit_script")" && pwd -P)"
_kit_version="${1:-1.99.1}"
export RUST_KIT="$_kit_root/.kit/$_kit_version/mac-arm64"
[ -x "$RUST_KIT/rust/bin/rustc" ] || { echo "Run install-mac.sh $_kit_version first." >&2; return 1; }
export PATH="$RUST_KIT/rust/bin:$RUST_KIT/tools:$RUST_KIT/binaryen/bin:$RUST_KIT/cmake/CMake.app/Contents/bin:$RUST_KIT/node/bin:$PATH"
export RUST_SRC_PATH="$RUST_KIT/rust/lib/rustlib/src/rust/library"
unset _kit_script _kit_root _kit_version
