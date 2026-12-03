#!/bin/bash
# Rebuild the file-conversion CLI from the signed FFmpeg 9.1 source.
set -euo pipefail
platform="${1:?Specify mac-arm64, win-x64, win-arm64 or win-x86}"
dest="${2:?Specify an output directory}"
here="$(cd "$(dirname "$0")" && pwd)"
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
mkdir -p "$dest"
dest="$(cd "$dest" && pwd)"
source_archive="$here/../source/ffmpeg-9.1.tar.xz"
checksum=$(shasum -a 256 "$source_archive")
[ "${checksum%% *}" = 1a4d394ae63d190a526cd052eb4415c156b5c5e2df37efab41a7de0b8fde2433 ] || { echo "Incorrect source archive digest." >&2; exit 1; }
tar -xf "$source_archive" -C "$stage"
cd "$stage/ffmpeg-9.1"
flags=(--disable-autodetect --disable-network --disable-debug --disable-doc --disable-devices --disable-ffplay --disable-ffprobe --disable-shared --enable-static --disable-x86asm)
program=ffmpeg
if [[ "$platform" == mac-arm64 ]]; then
  export MACOSX_DEPLOYMENT_TARGET=13.5
  flags+=(--cc=/usr/bin/clang --arch=arm64 --extra-cflags=-mmacosx-version-min=13.5 --extra-ldflags=-mmacosx-version-min=13.5)
else
  case "$platform" in
    win-x64) arch=x86_64 ;;
    win-arm64) arch=aarch64 ;;
    win-x86) arch=i686 ;;
    *) echo "Unknown platform: $platform" >&2; exit 1 ;;
  esac
  bindir="${3:?Specify the absolute LLVM-MinGW bin directory}"
  prefix="$bindir/$arch-w64-mingw32-"
  flags+=(--enable-cross-compile --target-os=mingw32 --arch="$arch" --cross-prefix="$prefix" --cc="${prefix}clang")
  program=ffmpeg.exe
fi
./configure "${flags[@]}"
make -j "${JOBS:-6}" "$program"
cp "$program" "$dest/$program"
