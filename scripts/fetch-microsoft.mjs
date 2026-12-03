import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, mkdtemp, readFile, rename, rm, stat } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const output = process.argv[2];
if (!output) throw new Error('Usage: node scripts/fetch-microsoft.mjs <new internal staging folder>');
const dest = path.resolve(output);
try { await stat(dest); throw new Error('Choose a new staging folder.'); }
catch (e) { if (e.code !== 'ENOENT') throw e; }
await mkdir(path.dirname(dest), {recursive:true});
const tmp = await mkdtemp(path.join(path.dirname(dest),'.microsoft-intake-'));
try {
  const manifest = JSON.parse(await readFile(fileURLToPath(new URL('../docs/microsoft-intake.json',import.meta.url))));
  for (const item of manifest) {
    const res = await fetch(item.url, {redirect:'error'});
    if (!res.ok || !res.body) throw new Error('Publisher download failed: '+item.name+' '+res.status);
    const target = path.join(tmp,item.name);
    await pipeline(res.body,createWriteStream(target));
    const h = createHash('sha256');
    for await (const chunk of createReadStream(target)) h.update(chunk);
    if (h.digest('hex') !== item.sha256) throw new Error('Publisher digest mismatch: '+item.name);
    console.log('Verified '+item.name);
  }
  await rename(tmp,dest);
} finally { await rm(tmp,{recursive:true,force:true}); }
