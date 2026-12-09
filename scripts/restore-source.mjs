import { ensureGitMirror, localGit } from './git-mirror.mjs';
import { digest, materializeAssets } from './git-assets.mjs';
import { mkdir, mkdtemp, readFile, rename, rm, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const [repo, prefix, destination] = process.argv.slice(2);
if (!repo || !/^[a-f0-9]{7,40}$/.test(prefix || '') || !destination) {
  throw new Error('Usage: node scripts/restore-source.mjs <egui|winit|craft-libs|winprint.rs> <commit> <new directory>');
}
const inventory = JSON.parse(await readFile(path.join(root,'inventory.json'),'utf8'));
const mirrors = JSON.parse(await readFile(path.join(root,'registry/git.json'),'utf8'));
const mirror = mirrors.find(item => item.name === repo);
const matches = mirror?.commits.filter(sha => sha.startsWith(prefix)) ?? [];
if (matches.length !== 1) throw new Error('No unique source snapshot matches this repository and revision.');
const revision = matches[0];
const snapshot = inventory.find(a => a.kind === 'source' && a.archive.startsWith(repo+'-') && a.revision === revision);
const output = path.resolve(destination);
try { await stat(output); throw new Error('Choose a new destination: '+output); }
catch (e) { if (e.code !== 'ENOENT') throw e; }
await mkdir(path.dirname(output),{recursive:true});
const tmp = await mkdtemp(path.join(path.dirname(output),'.restore-'));
async function unpack(relative, sha, strip) {
  const file = path.join(root, relative);
  if (await digest(file) !== sha) throw new Error('Snapshot checksum mismatch: '+relative);
  const result = spawnSync('tar',['-xf',file,'-C',tmp,'--strip-components='+strip],{stdio:'inherit'});
  if (result.error || result.status !== 0) throw new Error('Snapshot extraction failed: '+relative);
}
try {
  if (snapshot) {
    await unpack(snapshot.files[0],snapshot.sha256,1);
  } else {
    const bare = await ensureGitMirror(root, mirror);
    // The destination can be on a different volume from the kit.
    localGit(['clone','--local','--no-hardlinks','--no-checkout',bare,tmp]);
    localGit(['-C',tmp,'-c','core.autocrlf=false','checkout','--quiet','--detach',revision]);
    await rm(path.join(tmp,'.git'), {recursive:true, force:true});
  }
  const count = await materializeAssets(root,tmp,repo,revision);
  await rename(tmp,output);
  console.log('Restored '+repo+' '+revision+' with '+count+' LFS assets to '+output);
} finally { await rm(tmp,{recursive:true,force:true}); }
