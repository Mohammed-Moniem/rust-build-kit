# Offline CPU speech recognition

This kit transcribes short recordings on your laptop using Qwen3-ASR. Choose **1.7b** when you prioritize English dictation accuracy, or **0.6b** for a smaller model. Both are multilingual INT8 exports. Accuracy and transcription speed depend on the recording and processor.

## First transcription

Download and extract the entire [main branch](https://github.com/Mohammed-Moniem/rust-build-kit/tree/main) on the connected transfer machine. Transfer the extracted kit or ZIP through your company’s intake process. Keep the directory structure and extract to a writable folder such as `C:\RustKit`. The launchers use the copies of Node and the native inference engine included in the checkout. No Rust installation, compiler, Python, GPU, API key, package manager or model service is required to transcribe.

In Terminal on an Apple Silicon Mac running macOS 13.5 or later, from the kit root:

```sh
bash speech/transcribe.sh --self-test
bash speech/transcribe.sh 1.7b "/path/to/recording.wav"
```

In Windows Command Prompt, from the kit root:

```bat
speech\transcribe.cmd --self-test
speech\transcribe.cmd 1.7b "C:\Recordings\recording.wav"
```

Substitute `0.6b` for `1.7b` to use the smaller model. Run from a writable copy of the kit. On first use the launcher assembles the chosen model in `.kit/speech/models` and verifies SHA-256. Subsequent invocations validate and reuse the assembled weights. The 1.7b decoder alone is about 2.04 GB. Reserve 4 GB of extra disk space to use both models, in addition to the extracted repository. The launcher prints the transcript to standard output. Your recording stays local.

**Audio format.** Supply one mono, 16 kHz, signed 16-bit PCM WAV of up to 30 seconds. For a long recording, export shorter utterances in this format. With no filename, the launcher uses the included 11-second JFK sample. The self-test checks two phrases in each supported model’s actual transcript. Run `--platform` to see the selected CPU architecture. Run `--verify` to check all published model parts, tokenizers, runtime binaries and the sample without transcribing.

## Platform support

| Laptop or app | Models |
| --- | --- |
| Apple Silicon Mac, Windows x64 or Windows ARM64 | 0.6b and 1.7b use the native CPU engine. |
| 32-bit Rust app on 64-bit Windows | Both models are available. Launch `speech\transcribe.cmd` with automatic architecture selection. Even from a 32-bit Command Prompt it selects the operating system’s native engine. |
| 32-bit Windows operating system | Use 0.6b. The bundled x86 engine stopped while loading 1.7b in testing. The 0.6b x86 process was tested on a 64-bit Windows host. |

## Included files and provenance

| Component | Source |
| --- | --- |
| Qwen3-ASR 0.6B INT8 | The sherpa-onnx distribution includes the frontend, encoder, decoder and tokenizer. [Upstream model distribution](https://k2-fsa.github.io/sherpa/onnx/qwen3-asr/pretrained.html) · [Local file inventory and archive checksum](models/0.6b/manifest.json) |
| Qwen3-ASR 1.7B INT8 | Community ONNX conversion of Qwen’s original weights. Revision `69eb686fd94a4a865bb5340a3d6ac0d7f1fec0d5`. [Pinned export](https://huggingface.co/thieunv-asilla/sherpa-onnx-qwen3-asr-1.7B-int8/tree/69eb686fd94a4a865bb5340a3d6ac0d7f1fec0d5) · [Local file inventory and checksums](models/1.7b/manifest.json) |
| CPU inference engine | Native sherpa-onnx 2.0.3 and ONNX Runtime 1.28.2. Includes Apple Silicon, Windows x64, Windows ARM64 and Windows x86 binaries. [Archive sources and local file checksums](runtime/manifest.json) |
| Launchers | The matching [Node binary archives](../payload/node) are part of the kit. The launchers use built-in operating-system archive and checksum utilities. Windows needs a modern Windows installation with `tar.exe` and `certutil.exe`. |
| Sample audio | Excerpt from President Kennedy’s 1961 inaugural address, distributed as a WAV by whisper.cpp. [Pinned sample source](https://github.com/ggml-org/whisper.cpp/blob/v1.8.2/samples/jfk.wav) |
| Licenses | [Qwen model license](licenses/Qwen-APACHE-2.0.txt) · [sherpa-onnx license](licenses/sherpa-onnx-LICENSE.txt) · [sherpa dependency notices](licenses/sherpa-dependencies/README.md) · [ONNX Runtime license](licenses/ONNX-Runtime-LICENSE.txt) · [third-party notices](licenses/ONNX-Runtime-ThirdPartyNotices.txt) |

Large ONNX files are split into ordinary Git files up to 48 MiB each. All model bytes and tokenizers travel with the main-branch checkout or ZIP. The SHA-256 value in each model inventory covers the complete ONNX file in the listed part order.

## Calling from a Rust app

Invoke the packaged Node executable with `speech/run.mjs`, the model ID and the WAV path as separate process arguments. Check the exit status, read UTF-8 text from stdout, and report stderr on failure. Run the platform launcher once to prepare Node. Applications that embed the engine can use the bundled [C API header](runtime/include/sherpa-onnx/c-api/c-api.h), native shared library and Windows import library. The command-line path above is the tested integration.
