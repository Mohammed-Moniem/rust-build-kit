import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const windows = process.platform === 'win32';
const platform = (windows ? 'win-' : 'mac-') + (process.arch === 'ia32' ? 'x86' : process.arch);
const env = {...process.env, CARGO_NET_OFFLINE:'true', CARGO_INCREMENTAL:'0',
  CARGO_PROFILE_TEST_DEBUG:'0', CARGO_PROFILE_DEV_DEBUG:'0',
  CARGO_TARGET_DIR:process.env.CARGO_TARGET_DIR || path.join(root,'.kit','intake-target')};
function run(program, args, output = 'inherit') {
  const res = spawnSync(program, args, {cwd:root, env, stdio:output, maxBuffer:4*1024*1024});
  if (res.error) throw res.error;
  if (res.status !== 0) throw new Error(program + ' failed (' + res.status + ') ' + (res.stderr || ''));
  return res.stdout;
}

if (!windows) {
  const sysroot = run('rustc',['--print','sysroot'],'pipe').toString().trim();
  const objcopy = path.join(sysroot,'lib/rustlib/aarch64-apple-darwin/bin/rust-objcopy');
  run(objcopy,['--version'],'pipe');
}
const fixture = mkdtempSync(path.join(tmpdir(), 'rust-intake-hold-'));
try {
  const crates = JSON.parse(readFileSync(path.join(root, 'registry/inventory.json'), 'utf8'));
  const held = crates.find(p => p.name === 'rustls-webpki' && p.version === '0.102.8');
  const record = ['version = 4', '[[package]]', 'name = "rustls-webpki"', 'version = "0.102.8"',
    'source = "registry+https://github.com/rust-lang/crates.io-index"', 'checksum = "' + held.sha256 + '"'];
  writeFileSync(path.join(fixture, 'Cargo.lock'), record.join('\n') + '\n');
  const result = spawnSync(process.execPath,['scripts/workspace.mjs','fetch',fixture],{cwd:root,env,encoding:'utf8'});
  if (result.status !== 3 || !result.stderr.includes('RUSTSEC-')) throw new Error('Advisory hold failed.');
  console.log('Confirmed the known vulnerable TLS dependency is stopped before fetching.');
} finally { rmSync(fixture, {recursive:true,force:true}); }

const sample = path.join(root, 'speech/sample/jfk.wav');
const wav = readFileSync(sample);
let samples;
for (let i = 12; i + 8 <= wav.length;) {
  const size = wav.readUInt32LE(i + 4);
  if (wav.toString('ascii',i,i+4) === 'data') { samples = wav.subarray(i+8,i+8+size); break; }
  i += 8 + size + size % 2;
}
const ffmpeg = path.join(root,'helpers','ffmpeg',platform, windows ? 'ffmpeg.exe' : 'ffmpeg');
const output = run(ffmpeg,['-v','error','-i',sample,'-f','s16le','-c:a','pcm_s16le','pipe:1'],'pipe');
if (!samples?.length || !output.equals(samples)) throw new Error('The bundled FFmpeg changed the PCM samples.');
console.log('Verified FFmpeg decoding on ' + platform);
if (process.arch !== 'ia32') run(process.execPath, ['helpers/node-pty/setup.mjs']);
const profiles = path.join(root,'registry/profiles');
for (const entry of readdirSync(profiles, {withFileTypes:true})) {
  if (!entry.isDirectory()) continue;
  console.log('Testing ' + entry.name + ' on ' + platform);
  run(process.execPath,['scripts/workspace.mjs','test',path.join(profiles,entry.name),'--jobs','3']);
}
console.log('Passed the offline dependency intake on ' + platform);
