#!/bin/bash
set -eu
ROOT="$(cd "$(dirname "$0")" && pwd -P)"
version=${1:-1.99.1}
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "Supply an exact Rust version." >&2; exit 1; }
[ "$(uname -sm)" = "Darwin arm64" ] || { echo "Open a native Apple Silicon terminal." >&2; exit 1; }
pack="$ROOT"
if [ "$version" != 1.99.1 ]; then pack="$ROOT/versions/$version"; fi
plan="$pack/scripts/plans/mac-arm64.txt"
[ -s "$plan" ] || { echo "Missing install plan for Rust $version." >&2; exit 1; }
base="$ROOT/.kit/$version"
dest="$base/mac-arm64"
# The nested rust-objcopy uses its sibling lib directory as its Mach-O run path.
link_host_llvm() {
  local lib="$1/rust/lib"
  local host="$lib/rustlib/aarch64-apple-darwin"
  if [ -f "$lib/libLLVM.dylib" ] && [ -x "$host/bin/rust-objcopy" ] && [ ! -e "$host/lib/libLLVM.dylib" ]; then
    ln -s ../../../libLLVM.dylib "$host/lib/libLLVM.dylib" || [ -f "$host/lib/libLLVM.dylib" ]
  fi
}
mkdir -p "$base"
if [ -d "$dest" ]; then
  if cmp -s "$plan" "$dest/install-plan.txt"; then
    link_host_llvm "$dest"
    echo "Already installed at $dest"
    exit 0
  fi
  echo "Install plan changed. Move $dest to a backup folder and rerun the installer." >&2
  exit 1
fi
stage="$base/.mac-arm64-installing"
mkdir "$stage" || { echo "An installation is in progress or was interrupted at $stage." >&2; exit 1; }
trap 'rm -rf "$stage"' EXIT
cd "$pack"
while IFS='|' read -r parts expected folder strip member; do
  IFS='+' read -r -a files <<< "$parts"
  input="${files[0]}"
  if [ "${#files[@]}" -gt 1 ]; then
    input="$stage/archive.tmp"
    cat "${files[@]}" > "$input"
  fi
  actual="$(shasum -a 256 "$input")"
  [ "${actual%% *}" = "$expected" ] || { echo "Checksum failed for $parts" >&2; exit 1; }
  echo "Installing ${files[0]##*/}"
  mkdir -p "$stage/$folder"
  args=(-xf "$input" -C "$stage/$folder" "--strip-components=$strip" --exclude '*/manifest.in')
  if [ "$member" != '*' ]; then args+=("$member"); fi
  /usr/bin/tar "${args[@]}"
done < "$plan"
rm -f "$stage/archive.tmp"
link_host_llvm "$stage"
cp "$plan" "$stage/install-plan.txt"
actual="$("$stage/rust/bin/rustc" --version)"
case "$actual" in "rustc $version "*) ;; *) echo "Unexpected installed compiler: $actual" >&2; exit 1;; esac
[ ! -e "$dest" ] || { echo "Already installed at $dest"; exit 0; }
/bin/mv "$stage" "$dest"
trap - EXIT
echo "Installed $dest"
