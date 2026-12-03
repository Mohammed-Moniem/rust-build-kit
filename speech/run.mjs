import { spawnSync } from 'node:child_process';
import { open } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { modelFiles, modelIds, runtimeFiles, speech, verifySpeech } from './assets.mjs';

const windows = process.platform === 'win32';
const platform = (windows ? 'win-' : process.platform === 'darwin' ? 'mac-' : process.platform + '-') +
  (process.arch === 'ia32' ? 'x86' : process.arch);
const sample = path.join(speech, 'sample', 'jfk.wav');
const help = 'Usage: transcribe 0.6b|1.7b [recording.wav] | --self-test [0.6b|1.7b] | --verify | --platform';

// Reject unsupported inputs before creating a model session. The native reader expects PCM WAV.
async function checkWave(file) {
  const fd = await open(file, 'r');
  const invalid = () => new Error('Use a mono, 16 kHz, 16-bit PCM WAV of up to 30 seconds.');
  try {
    const size = (await fd.stat()).size;
    async function read(position, count) {
      const buffer = Buffer.alloc(count);
      if ((await fd.read(buffer, 0, count, position)).bytesRead !== count) throw invalid();
      return buffer;
    }
    const riff = await read(0, 12);
    if (riff.toString('ascii',0,4) !== 'RIFF' || riff.toString('ascii',8,12) !== 'WAVE') throw invalid();
    let pcm = false, dataBytes = 0;
    for (let pos = 12; pos + 8 <= size;) {
      const header = await read(pos, 8);
      const length = header.readUInt32LE(4);
      const type = header.toString('ascii',0,4);
      pos += 8;
      if (pos + length > size) throw invalid();
      if (type === 'fmt ' && length >= 16) {
        const fmt = await read(pos,16);
        pcm = fmt.readUInt16LE(0) === 1 && fmt.readUInt16LE(2) === 1 &&
              fmt.readUInt32LE(4) === 16000 && fmt.readUInt16LE(14) === 16;
      }
      if (type === 'data') dataBytes = length;
      pos += length + (length % 2);
    }
    if (!pcm || !dataBytes || dataBytes % 2 || dataBytes > 30 * 32000) throw invalid();
  } finally { await fd.close(); }
}

const largeModelOnWindows = '1.7b needs a 64-bit Windows engine. On x64 or ARM64 Windows, run speech\\transcribe.cmd with automatic architecture selection. On 32-bit Windows use 0.6b.';

async function transcribe(id, audio) {
  if (platform === 'win-x86' && id === '1.7b') throw new Error(largeModelOnWindows);
  await checkWave(audio);
  const program = await runtimeFiles(platform);
  const weights = await modelFiles(id);
  const args = [
    '--provider=cpu', '--num-threads=' + Math.min(4, availableParallelism()),
    '--qwen3-asr-conv-frontend=' + weights['conv_frontend.onnx'],
    '--qwen3-asr-encoder=' + weights['encoder.int8.onnx'],
    '--qwen3-asr-decoder=' + weights['decoder.int8.onnx'],
    '--qwen3-asr-tokenizer=' + path.dirname(weights['tokenizer/vocab.json']),
    audio,
  ];
  const result = spawnSync(program,args,{encoding:'utf8',windowsHide:true,maxBuffer:4*1024*1024});
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const detail = result.stderr.trim().split(/\r?\n/).slice(-7).join('\n');
    throw new Error('Speech engine failed on ' + platform + ' (' + (result.signal || result.status) + ')\n' + detail);
  }
  const data = JSON.parse(result.stdout.trim());
  if (typeof data.text !== 'string') throw new Error('Unexpected speech engine output.');
  // Some Qwen exports prefix the transcription with a language field.
  return data.text.trim().replace(/^language\s+[^<>\r\n]{1,64}<asr_text>\s*/i, '');
}

async function main(args) {
  const [action, value] = args;
  if (!action || action === '--help') { console.log(help); return; }
  if (action === '--platform' && args.length === 1) { console.log(platform); return; }
  if (action === '--verify' && args.length === 1) { await verifySpeech(); return; }
  if (action === '--self-test' && args.length <= 2 && (!value || modelIds.includes(value))) {
    const supported = platform === 'win-x86' ? ['0.6b'] : modelIds;
    if (!value && platform === 'win-x86') console.error(largeModelOnWindows);
    for (const id of value ? [value] : supported) {
      const text = await transcribe(id,sample);
      console.log(platform + ' ' + id + ' — ' + text);
      const words = text.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ');
      if (!words.includes('ask not what your country can do for you') ||
          !words.includes('what you can do for your country')) throw new Error('Sample transcript did not match.');
    }
    return;
  }
  if (!modelIds.includes(action) || args.length > 2) throw new Error(help);
  console.log(await transcribe(action,value ? path.resolve(value) : sample));
}

main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
