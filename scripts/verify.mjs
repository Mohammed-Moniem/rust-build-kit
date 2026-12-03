import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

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
