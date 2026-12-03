import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { chmod, mkdir, mkdtemp, readFile, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const packages = JSON.parse(await readFile(path.join(here, 'npm.json'), 'utf8'));
const windowsX86 = process.platform === 'win32' && process.arch === 'ia32';
const directory = path.resolve(here, '../../.kit/helpers', windowsX86 ? 'node-pty-1.1.0-x86' : 'node-pty-1.1.0');
const modules = path.join(directory, 'node_modules');

if (!windowsX86 && (!['darwin', 'win32'].includes(process.platform) || !['arm64','x64'].includes(process.arch))) {
  throw new Error('Use a bundled macOS or Windows Node runtime.');
}
if (windowsX86) {
  const inventory = JSON.parse(await readFile(path.join(here, '../inventory.json'), 'utf8'));
  const file = 'node-pty-1.1.0-win32-ia32.tar.gz';
  const entry = inventory.files.find(asset => asset.file === 'helpers/node-pty/' + file);
  if (!entry) throw new Error('Missing Windows x86 helper inventory.');
  packages.push({ name: 'node-pty', file, sha256: entry.sha256 });
}
await mkdir(directory, { recursive: true });
const stage = await mkdtemp(path.join(directory, 'install-'));
try {
  for (const pkg of packages) {
    const archive = path.join(here, pkg.file);
    const contents = await readFile(archive);
    if ((pkg.integrity && 'sha512-' + createHash('sha512').update(contents).digest('base64') !== pkg.integrity) ||
        createHash('sha256').update(contents).digest('hex') !== pkg.sha256) {
      throw new Error('Damaged npm package ' + pkg.name);
    }
    const target = path.join(stage, pkg.name);
    await mkdir(target, { recursive: true });
    const result = spawnSync('tar', ['-xf', archive, '--strip-components=1', '-C', target], {stdio:'inherit'});
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error('Unable to extract ' + pkg.file);
  }
  try { await stat(modules); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    try { await rename(stage, modules); }
    catch (e) { if (!['ENOTEMPTY','EEXIST','EPERM'].includes(e.code)) throw e; await stat(modules); }
  }
} finally { await rm(stage, {recursive:true,force:true}); }

if (process.platform === 'darwin') {
  // npm stores this upstream executable as 0644. Restore its execute bit after extraction.
  await chmod(path.join(modules, 'node-pty/prebuilds', 'darwin-' + process.arch, 'spawn-helper'), 0o755);
}
const pty = createRequire(path.join(directory, 'check.cjs'))('node-pty');
const win = process.platform === 'win32';
const shell = win ? process.env.ComSpec || 'cmd.exe' : '/bin/sh';
const args = win ? ['/d', '/c', 'echo KIT_PTY_READY'] : ['-c', 'printf "KIT_PTY_READY\\n"'];
const backends = win ? [{ useConpty: true }, { useConpty: false }] : [{}];
for (const backend of backends) {
  const child = pty.spawn(shell, args, { cols: 80, rows: 24, ...backend });
  let output = '';
  child.onData(text => { output += text; });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { child.kill(); reject(new Error('PTY self-test timed out')); }, 15000);
    child.onExit(({ exitCode }) => {
      clearTimeout(timer);
      if (exitCode === 0 && output.includes('KIT_PTY_READY')) resolve();
      else reject(new Error('PTY self-test failed for ' + process.platform + '-' + process.arch));
    });
  });
}
const message = 'Offline PTY passed on ' + process.platform + '-' + process.arch + '. Modules: ' + modules + '\n';
await new Promise((resolve, reject) => {
  process.stdout.write(message, error => error ? reject(error) : resolve());
});
// node-pty 1.1.0 leaves its ConPTY pipe worker listening after a normal shell exit.
// This standalone setup process owns that worker. The exit event and output were verified above.
if (win) process.exit(0);
