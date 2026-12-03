import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, mkdtemp, readFile, rename, rm, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const [repo, prefix, destination] = process.argv.slice(2);
if (!repo || !/^[a-f0-9]{7,40}$/.test(prefix || '') || !destination) {
  throw new Error('Usage: node scripts/restore-source.mjs <egui|winit|craft-libs> <commit> <new directory>');
}
const inventory = JSON.parse(await readFile(path.join(root,'inventory.json'),'utf8'));
const matches = inventory.filter(a => a.kind==='source' && a.archive.startsWith(repo+'-') && a.revision.startsWith(prefix));
if (matches.length !== 1) throw new Error('No unique source snapshot matches this repository and revision.');
const selected = matches[0];
const output = path.resolve(destination);
try { await stat(output); throw new Error('Choose a new destination: '+output); }
catch (e) { if (e.code !== 'ENOENT') throw e; }
await mkdir(path.dirname(output),{recursive:true});
const tmp = await mkdtemp(path.join(path.dirname(output),'.restore-'));
async function digest(file) {
  const hash = createHash('sha256');
  for await (const data of createReadStream(file)) hash.update(data);
  return hash.digest('hex');
}
async function unpack(relative, sha, strip) {
  const file = path.join(root, relative);
  if (await digest(file) !== sha) throw new Error('Snapshot checksum mismatch: '+relative);
  const result = spawnSync('tar',['-xf',file,'-C',tmp,'--strip-components='+strip],{stdio:'inherit'});
  if (result.error || result.status !== 0) throw new Error('Snapshot extraction failed: '+relative);
}
try {
  await unpack(selected.files[0],selected.sha256,1);
  const lfs = JSON.parse(await readFile(path.join(root,'registry/lfs.json'),'utf8'));
  const assets = lfs.files.filter(f => f.repository===repo && f.commit===selected.revision);
  if (assets.length) {
    await unpack(lfs.archive,lfs.sha256,0);
    for (const asset of assets) {
      if (await digest(path.join(tmp,asset.path)) !== asset.sha256) throw new Error('LFS checksum mismatch: '+asset.path);
    }
  }
  await rename(tmp,output);
  console.log('Restored '+repo+' '+selected.revision+' with '+assets.length+' LFS assets to '+output);
} finally { await rm(tmp,{recursive:true,force:true}); }
