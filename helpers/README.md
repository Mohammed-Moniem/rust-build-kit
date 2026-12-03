# Offline native helpers

## FFmpeg

The kit supplies FFmpeg 9.1 for Apple Silicon and Windows x64, ARM64 and x86. Select the CLI under `helpers/ffmpeg/<platform>`. These builds support local file and pipe conversion. Network support, external codec libraries, device capture, ffplay and ffprobe are disabled.

Convert a local recording to the input format used by the speech kit:

```sh
helpers/ffmpeg/mac-arm64/ffmpeg -i recording.m4a -ac 1 -ar 16000 -c:a pcm_s16le recording.wav
```

```bat
helpers\ffmpeg\win-x64\ffmpeg.exe -i recording.m4a -ac 1 -ar 16000 -c:a pcm_s16le recording.wav
```

The exact corresponding source, the release signature and the FFmpeg project's public verification key are in [source](source). The release key fingerprint is `FCF986EA15E6E293A5644F10B4322F04D67658D8`. The source archive includes the library license texts. The build configuration uses LGPL 2.1 or later. macOS builds use Apple Clang. Windows builds use the upstream LLVM-MinGW 20261202 UCRT toolchain. The recipe accepts the extracted cross-compiler's absolute bin path as its third argument. [Build recipe](ffmpeg/build.sh) · [Source verification](https://ffmpeg.org/download.html#releases) · [File checksums](inventory.json)

## node-pty and WinPTY

Activate the matching kit Node runtime and run:

```sh
node helpers/node-pty/setup.mjs
```

The installer verifies the two official npm archives and starts a short-lived local shell to test the native pseudoterminal. On Windows it tests both ConPTY and WinPTY. The offline modules are installed into `.kit/helpers/node-pty-1.1.0/node_modules` on Apple Silicon and 64-bit Windows. The 32-bit Windows copy uses `.kit/helpers/node-pty-1.1.0-x86/node_modules`. No npm installation is needed. [npm inventory](node-pty/npm.json) · [Upstream node-pty](https://github.com/microsoft/node-pty)

Microsoft supplies the Apple Silicon, Windows x64 and Windows ARM64 binaries. The kit supplies the five Windows x86 binaries built from the same published node-pty and WinPTY sources with Node 22.23.5 and LLVM-MinGW 20261202. Two builds produced identical SHA-256 values. The archive, its individual file hashes, the Node header archive and x86 import library are recorded in the [helper inventory](inventory.json). The published npm archives remain intact. Organization-specific signing stays with the deployment team.

To rebuild the x86 binaries on Apple Silicon, run the setup command above, extract `helpers/source/node-v22.23.5-headers.tar.gz` into a temporary directory, and use the LLVM-MinGW compiler recorded in the inventory. Substitute the paths to the extracted headers, compiler and desired output directory.

```sh
python3 helpers/node-pty/build-x86.py .kit/helpers/node-pty-1.1.0/node_modules \
  "/path/to/node-v22.23.5/include/node" helpers/source/node-x86.lib \
  "/path/to/llvm-mingw/bin" "/path/to/output"
```
