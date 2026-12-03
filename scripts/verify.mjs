import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('../', import.meta.url));
const json = async (base, file) => JSON.parse(await readFile(path.join(base,file),'utf8'));
async function verify(base, files, bytes, sha256, published = '') {
  const hash = createHash('sha256');
  const [algorithm, expected] = published.split(':');
  const official = expected && createHash(algorithm);
  let size = 0;
  for (const file of files) {
    if (path.isAbsolute(file) || file.split(/[\\/]/).includes('..')) throw new Error('Invalid inventory path: ' + file);
    for await (const data of createReadStream(path.join(base,file))) {
      hash.update(data);
      if (official) official.update(data);
      size += data.length;
    }
  }
  if (size !== bytes || hash.digest('hex') !== sha256 || (official && official.digest('hex') !== expected)) {
    throw new Error('Verification failed: ' + files.join(', '));
  }
  return size;
}
async function verifyPack(base, label) {
  const items = await json(base,'inventory.json');
  const listed = new Set();
  let bytes = 0;
  for (const item of items) {
    for (const file of item.files) {
      if (!/^payload\/[\w-]+\/[\w.-]+$/.test(file) || listed.has(file)) throw new Error('Unexpected path: ' + file);
      listed.add(file);
    }
    bytes += await verify(base,item.files,item.bytes,item.sha256,item.upstreamDigest);
  }
  for (const group of await readdir(path.join(base,'payload'))) {
    for (const file of await readdir(path.join(base,'payload',group))) {
      if (!listed.has('payload/'+group+'/'+file)) throw new Error('Unlisted payload: ' + file);
    }
  }
  console.log(label + ': ' + items.length + ' archives, ' + bytes + ' bytes verified.');
}
await verifyPack(root,'Standard kit');
for (const version of await readdir(path.join(root,'versions'))) {
  await verifyPack(path.join(root,'versions',version),'Rust '+version);
}
const crates = await json(root,'registry/inventory.json');
for (const c of crates) await verify(root,[c.file],c.bytes,c.sha256);
const reviewBase = path.join(root,'review');
for (const c of await json(reviewBase,'inventory.json')) await verify(reviewBase,[c.file],c.bytes,c.sha256);
const git = await json(root,'registry/git.json');
for (const g of git) await verify(root,g.files,g.bytes,g.sha256);
console.log('Verified '+crates.length+' registry archives and '+git.length+' offline Git bundles.');

const lfs = await json(root,'registry/lfs.json');
await verify(root,[lfs.archive],lfs.bytes,lfs.sha256);
console.log('Verified the source asset archive for '+lfs.files.length+' upstream Git LFS paths.');

const catalog = await json(root,'catalog/index.json');
let manifests = 0;
for (const release of catalog) {
  if (release.format === 'legacy') continue;
  if (release.format !== 'v2' || release.file !== release.version+'.toml.gz') throw new Error('Invalid catalog entry');
  const manifest = gunzipSync(await readFile(path.join(root,'catalog',release.file)));
  if (createHash('sha256').update(manifest).digest('hex') !== release.sha256) throw new Error('Damaged release manifest for '+release.version);
  manifests++;
}
console.log('Verified '+manifests+' archived manifests in the '+catalog.length+'-release stable catalog.');

const { verifySpeech } = await import('../speech/assets.mjs');
await verifySpeech();

const inventoryKeys = new Set(crates.map(p => p.name + '@' + p.version));
for (const [name, versions] of Object.entries(await json(root,'registry/profiles/versions.json'))) {
  for (const version of versions) {
    if (!inventoryKeys.has(name + '@' + version)) throw new Error('Missing intake version: ' + name + '@' + version);
  }
}
const audioGraph = await json(root,'registry/locks/filmcraft-audio-intake.json');
const receipts = new Map(crates.map(p => [p.name + '@' + p.version, p.sha256]));
for (const p of audioGraph.packages) {
  if (receipts.get(p.name + '@' + p.version) !== p.sha256) throw new Error('Missing upstream audio crate ' + p.name);
}
const helpers = await json(root,'helpers/inventory.json');
for (const asset of helpers.files) await verify(root,[asset.file],asset.bytes,asset.sha256);
for (const pkg of await json(root,'helpers/node-pty/npm.json')) {
  await verify(root,['helpers/node-pty/' + pkg.file],pkg.bytes,pkg.sha256);
}
const security = await json(root,'security/crate-advisories.json');
if (security.versionsChecked !== inventoryKeys.size || !/^\d{4}-\d{2}-\d{2}$/.test(security.checkedOn)) {
  throw new Error('Refresh the advisory snapshot after changing the registry inventory.');
}
console.log('Verified intake versions, the upstream audio dependency graph and native helper assets.');
