import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdtemp, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { materializeAssets } from './git-assets.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const [mode, arg, ...flags] = process.argv.slice(2);
if (!['check', 'build', 'test', 'fetch'].includes(mode) || !arg) {
  console.error('Usage: node scripts/workspace.mjs check|fetch|build|test <workspace-directory> [Cargo options]');
  process.exit(2);
}
const project = path.resolve(arg);
const lock = await readFile(path.join(project, 'Cargo.lock'), 'utf8');
const registry = JSON.parse(await readFile(path.join(root, 'registry/inventory.json'), 'utf8'));
const mirrors = JSON.parse(await readFile(path.join(root, 'registry/git.json'), 'utf8'));
const byVersion = new Map(registry.map(p => [p.name + '@' + p.version, p]));
const normalized = url => url.replace(/\.git$/, '').replace(/\/$/, '');
const needed = new Map();
const git = new Map();
const gaps = [];
const blocks = lock.split(/^\[\[package\]\]\s*$/m).slice(1);
if (!blocks.length) throw new Error('Expected a generated Cargo.lock with [[package]] records.');
for (const block of blocks) {
  const get = key => block.match(new RegExp('^' + key + ' = "([^"]*)"', 'm'))?.[1];
  const name = get('name'), version = get('version'), source = get('source');
  if (!name || !version) throw new Error('Malformed package record in Cargo.lock.');
  if (!source) continue;
  const id = name + '@' + version;
  if (source === 'registry+https://github.com/rust-lang/crates.io-index') {
    const p = byVersion.get(id);
    if (p && p.sha256 === get('checksum')) needed.set(id, p);
    else gaps.push(id + ' missing archive or different lockfile checksum');
  } else if (source.startsWith('git+')) {
    const url = source.slice(4).split(/[?#]/)[0];
    const rev = source.split('#')[1];
    const match = mirrors.find(m => normalized(m.url) === normalized(url) && m.commits.includes(rev));
    if (match) git.set(url, match);
    else gaps.push(id + ' missing Git revision');
  } else gaps.push(id + ' uses another registry or source');
}
console.log('Matched ' + needed.size + ' registry packages and ' + git.size + ' Git URLs.');
if (gaps.length) {
  console.error(gaps.join('\n'));
  process.exit(1);
}
const policy = JSON.parse(await readFile(path.join(root, 'security/crate-advisories.json'), 'utf8'));
const flagged = policy.matches.filter(entry => needed.has(entry.name + '@' + entry.version));
const holds = [];
for (const entry of flagged) {
  const advisories = entry.advisories.filter(a => !['unmaintained', 'notice', 'yanked'].includes(a.kind));
  if (advisories.length) {
    holds.push(entry.name + '@' + entry.version + ' — ' + advisories.map(a => a.id).join(', '));
  }
}
if (holds.length) {
  console.error('Known security advisories in this lockfile (' + policy.checkedOn + '):\n' + holds.join('\n'));
  console.error('See security/crate-advisories.json and docs/dependency-intake.md for upgrade paths.');
  if (mode !== 'check') process.exit(3);
}
if (mode === 'check') process.exit(0);

function run(command, args, cwd, env = process.env) {
  const result = spawnSync(command, args, {cwd, env, stdio:'inherit'});
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(command + ' failed with status ' + result.status);
}
async function digest(file) {
  const h = createHash('sha256');
  for await (const bytes of createReadStream(file)) h.update(bytes);
  return h.digest('hex');
}
async function hashTree(dir, prefix = '', table = {}) {
  for (const entry of await readdir(path.join(dir, prefix), {withFileTypes:true})) {
    const rel = prefix + entry.name;
    if (entry.isDirectory()) await hashTree(dir, rel + '/', table);
    else if (entry.isFile()) table[rel] = await digest(path.join(dir, rel));
    else throw new Error('Unsupported entry in crate: ' + rel);
  }
  return table;
}
const data = path.join(root, '.kit', 'workspace-dependencies');
const vendor = path.join(data, 'vendor');
await mkdir(vendor, {recursive:true});
for (const p of needed.values()) {
  const file = path.join(root, p.file);
  if (await digest(file) !== p.sha256) throw new Error('Damaged crate archive: ' + p.name);
  const dest = path.join(vendor, p.name + '-' + p.version);
  try {
    const existing = JSON.parse(await readFile(path.join(dest, '.cargo-checksum.json'), 'utf8'));
    if (existing.package !== p.sha256) throw new Error('Cached crate has another checksum: ' + dest);
    continue;
  } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const tmp = await mkdtemp(path.join(data, 'extract-'));
  try {
    run('tar', ['-xf', file, '--strip-components=1', '-C', tmp], root);
    await writeFile(path.join(tmp, '.cargo-checksum.json'), JSON.stringify({files:await hashTree(tmp), package:p.sha256}));
    await rename(tmp, dest);
  } finally { await rm(tmp, {recursive:true, force:true}); }
}
const env = {...process.env, GIT_ALLOW_PROTOCOL:'file', GIT_TERMINAL_PROMPT:'0', GIT_LFS_SKIP_SMUDGE:'1',
  CARGO_HOME:path.join(data,'cargo-home'), CARGO_NET_GIT_FETCH_WITH_CLI:'true'};
let i = Number(env.GIT_CONFIG_COUNT || 0);
for (const [original, m] of git) {
  const bare = path.join(data, 'git', m.name + '.git');
  await mkdir(path.dirname(bare), {recursive:true});
  try { await stat(path.join(bare, 'HEAD')); }
  catch (e) {
    if (e.code !== 'ENOENT') throw e;
    const tmp = await mkdtemp(path.join(data, 'mirror-'));
    try {
      const bundle = path.join(tmp, 'intake.bundle');
      const out = createWriteStream(bundle);
      const done = new Promise((resolve,reject) => { out.on('finish',resolve); out.on('error',reject); });
      const hash = createHash('sha256');
      for (const f of m.files) {
        for await (const chunk of createReadStream(path.join(root, f))) {
          hash.update(chunk);
          if (!out.write(chunk)) await new Promise(resolve => out.once('drain',resolve));
        }
      }
      out.end(); await done;
      if (hash.digest('hex') !== m.sha256) throw new Error('Damaged Git bundle: ' + m.name);
      const repo = path.join(tmp, 'repo.git');
      run('git', ['clone', '--mirror', bundle, repo], root, env);
      for (const commit of m.commits) run('git', ['--git-dir',repo,'cat-file','-e',commit+'^{commit}'], root, env);
      await rename(repo, bare);
    } finally { await rm(tmp, {recursive:true, force:true}); }
  }
  env['GIT_CONFIG_KEY_' + i] = 'url.' + pathToFileURL(bare).href + '.insteadOf';
  env['GIT_CONFIG_VALUE_' + i++] = original;
}
env.GIT_CONFIG_COUNT = String(i);
const config = ['--config','source.crates-io.replace-with="kit-vendor"',
  '--config','source.kit-vendor.directory='+JSON.stringify(vendor)];
if (needed.has('gemm-f16@0.19.0')) {
  // In this upstream version the ARM half-precision assembly helpers must inline
  // into the feature-gated kernels. Keep runtime CPU detection and the crate bytes intact.
  for (const profile of ['dev', 'test']) {
    config.push('--config', 'profile.' + profile + '.package."gemm-f16@0.19.0".opt-level=2');
  }
}
// Cargo treats the original Git URL as remote. Git rewrites it to a local
// bundle mirror and allows only file transport during this initial fetch.
run('cargo', [...config,'--config','net.offline='+String(git.size===0),'fetch','--locked'], project, env);
if (git.size) {
  const lfs = JSON.parse(await readFile(path.join(root,'registry/lfs.json'),'utf8'));
  const commits = new Map(lfs.files.map(a => [a.commit,a.repository]));
  const checkouts = path.join(env.CARGO_HOME,'git','checkouts');
  for (const folder of await readdir(checkouts)) {
    const base = path.join(checkouts,folder);
    for (const entry of await readdir(base,{withFileTypes:true})) {
      if (!entry.isDirectory() || ![...commits.keys()].some(sha => sha.startsWith(entry.name))) continue;
      const location = path.join(base,entry.name);
      const rev = spawnSync('git',['-C',location,'rev-parse','HEAD'],{encoding:'utf8',env});
      if (rev.error || rev.status !== 0) throw new Error('Cannot read Cargo checkout revision: '+location);
      const commit = rev.stdout.trim();
      if (commits.has(commit)) await materializeAssets(root,location,commits.get(commit),commit);
    }
  }
}
if (mode !== 'fetch') run('cargo', [...config, mode, '--frozen', ...flags], project, env);
