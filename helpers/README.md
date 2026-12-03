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

The installer validates the two official npm archives, extracts them into `.kit/helpers/node-pty-1.1.0/node_modules` and starts a short-lived local shell to test the native pseudoterminal. It runs without npm, a package registry, or a global installation. Microsoft's package includes prebuilt modules for Apple Silicon and 64-bit Windows x64/ARM64. On 32-bit Windows, the upstream package contains source but no x86 prebuild. Keep the package's native binaries and notices together. Organization-specific code signing remains a deployment step. [npm inventory](node-pty/npm.json) · [Upstream node-pty](https://github.com/microsoft/node-pty)
