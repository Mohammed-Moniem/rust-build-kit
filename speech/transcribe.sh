#!/bin/bash
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
[ "$(uname -sm)" = "Darwin arm64" ] || { echo "Open Terminal natively on an Apple Silicon Mac." >&2; exit 1; }
name=node-v24.21.0-darwin-arm64
cache="$here/../.kit/speech/$name"
if [ ! -x "$cache/node" ]; then
  archive="$here/../payload/node/$name.tar.xz"
  checksum=$(/usr/bin/shasum -a 256 "$archive")
  [ "${checksum%% *}" = 6239d4cf92d864487ec8cd3615038f7b67e7f58b77b21cd2f09ea9fbd68065fe ] || { echo "Bundled Node archive failed checksum." >&2; exit 1; }
  mkdir -p "$cache"
  stage=$(mktemp -d "$cache/stage.XXXXXXXX")
  trap 'rm -rf "$stage"' EXIT
  /usr/bin/tar -xf "$archive" -C "$stage" --strip-components=2 "$name/bin/node"
  mv -f "$stage/node" "$cache/node"
  rmdir "$stage"
  trap - EXIT
fi
exec "$cache/node" "$here/run.mjs" "$@"
