import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const kit = process.env.RUST_KIT;
if (!kit) throw new Error('Activate the toolchain in this terminal first.');
const win = process.platform === 'win32';
const x86 = win && path.basename(kit) === 'win-x86';
const suffix = win ? '.exe' : '';
const bin = path.join(kit, 'rust', 'bin');
const platform = path.basename(kit);
const host = {'mac-arm64':'aarch64-apple-darwin','win-x64':'x86_64-pc-windows-msvc',
  'win-arm64':'aarch64-pc-windows-msvc','win-x86':'i686-pc-windows-msvc'}[platform];
const version = path.basename(path.dirname(kit));
function run(exe, args, cwd = root, expect) {
  console.log('Running',path.basename(exe),...args);
  const r = spawnSync(exe, args, {cwd, encoding:'utf8', env, timeout:300_000});
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.stderr) process.stderr.write(r.stderr);
  if (r.error || r.status !== 0 || (expect && !expect.test(r.stdout))) {
    throw new Error('Failed: ' + exe + ' ' + args.join(' ') + (r.error ? ' ('+r.error.message+')' : ''));
  }
}
const out = path.join(root, '.verify');
mkdirSync(out, {recursive:true});
const work = mkdtempSync(path.join(out, platform+'-'));
const env = {...process.env, RUSTC:path.join(bin,'rustc'+suffix),
  CARGO_HOME:path.join(work,'cargo-home'), CARGO_NET_OFFLINE:'true',
  CARGO_TARGET_DIR:path.join(work,'target')};
const cargo = path.join(bin,'cargo'+suffix);
const rustc = env.RUSTC;
run(rustc,['-vV'],root,new RegExp('host: '+host));
run(rustc,['--version'],root,new RegExp('^rustc '+version.replaceAll('.','\\.')+' '));
for (const name of ['rustfmt','rust-analyzer','cargo-clippy']) run(path.join(bin,name+suffix),['--version']);
if (!existsSync(path.join(kit,'rust/lib/rustlib/src/rust/library/core/src/lib.rs'))) throw new Error('Missing Rust library sources');
if (version !== '1.99.1') {
  const test = path.join(work,'version-test'+suffix);
  run(rustc,['--test',path.join(root,'checks/version.rs'),'-o',test]);
  run(test,[],root,/1 passed/);
  console.log('Rust '+version+' compiler, executable, tooling and library sources verified.');
  process.exit(0);
}
if (!process.version.startsWith(x86?'v22.23.5':'v24.21.0')) throw new Error('Run this check with the kit Node runtime.');
const sample = path.join(root, 'checks/rust');
run(cargo,['fmt','--check'],sample);
run(cargo,['clippy','--frozen','--all-targets','--','-D','warnings'],sample);
run(cargo,['test','--frozen'],sample);
run(cargo,['nextest','run','--frozen'],sample);
run(cargo,['build','--frozen','--target','wasm32-unknown-unknown'],sample);
const wasm = path.join(work,'target/wasm32-unknown-unknown/debug/toolchain_check.wasm');
if (!readFileSync(wasm).subarray(0,4).equals(Buffer.from([0,97,115,109]))) throw new Error('Missing WebAssembly header');
run(path.join(kit,'tools','wasm-bindgen'+suffix),['--version'],root,/0\.2\.129/);
const js = path.join(work,'bindings');
run(path.join(kit,'tools','wasm-bindgen'+suffix),['--target','nodejs','--out-dir',js,wasm]);
run(process.execPath,['-e','if(require(process.argv[1]).answer() !== 42) process.exit(1)',path.join(js,'toolchain_check.js')]);
run(path.join(kit,'tools','trunk'+suffix),['--version']);
run(path.join(kit,'binaryen','bin','wasm-opt'+suffix),['--all-features','-Os',wasm,'-o',path.join(work,'optimized.wasm')]);
if (!win) {
  run(cargo,['build','--frozen','--target','x86_64-apple-darwin'],sample);
  run(cargo,['build','--frozen','--target',host],sample);
  const fat = path.join(work,'universal.dylib');
  run('lipo',['-create',...['x86_64-apple-darwin',host].map(t=>path.join(work,'target',t,'debug/libtoolchain_check.dylib')),'-output',fat]);
  run('lipo',[fat,'-verify_arch','arm64','x86_64']);
}
const cmakeBin = path.join(kit,'cmake',...(win ? ['bin'] : ['CMake.app','Contents','bin']));
const cmake = path.join(cmakeBin,'cmake'+suffix);
const cbuild = path.join(work,'c-build');
run(cmake,['--version'],root,/cmake version 3\.31\.10/);
run(cmake,['-S',path.join(root,'checks/cmake'),'-B',cbuild,'-G',win?'NMake Makefiles':'Unix Makefiles']);
run(cmake,['--build',cbuild]);
run(path.join(cmakeBin,'ctest'+suffix),['--test-dir',cbuild,'--output-on-failure']);
if (win) {
  const git = path.join(kit,'git','cmd','git.exe');
  run(git,['--version'],root,/2\.56\.1/);
  const mirror = path.join(work,'test-git');
  const bundle = path.join(work,'test.bundle');
  run(git,['init','-b','main',mirror]);
  run(git,['-c','user.name=Kit Test','-c','user.email=test@localhost','-c','commit.gpgsign=false','commit','--allow-empty','-m','Test offline Git'],mirror);
  run(git,['bundle','create',bundle,'--all'],mirror);
  run(git,['clone',bundle,path.join(work,'restored-git')]);
  const dotnet = path.join(kit,'dotnet','dotnet.exe');
  const wix = path.join(kit,'wix','wix.dll');
  run(dotnet,[wix,'--version'],root,/5\.0\.2/);
  run(dotnet,[wix,'build','-arch',platform.slice(4),'checks/installer.wxs','-o',path.join(work,'check.msi')]);
  if (!existsSync(path.join(work,'check.msi'))) throw new Error('Missing MSI output');
}
console.log('Passed '+platform+' toolchain checks in '+work);
