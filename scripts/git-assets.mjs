import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

export async function digest(file) {
  const hash = createHash('sha256');
  for await (const data of createReadStream(file)) hash.update(data);
  return hash.digest('hex');
}

export async function materializeAssets(root, directory, repository, revision) {
  const lfs = JSON.parse(await readFile(path.join(root,'registry/lfs.json'),'utf8'));
  const assetRevision = lfs.equivalentRevisions?.[revision] ?? revision;
  const assets = lfs.files.filter(a => a.repository === repository && a.commit === assetRevision);
  if (!assets.length) return 0;
  const archive = path.join(root,lfs.archive);
  if (await digest(archive) !== lfs.sha256) throw new Error('Damaged Git asset archive: '+lfs.archive);
  if (assets.length !== lfs.files.length) throw new Error('Expected an asset archive for a single Git revision.');
  const result = spawnSync('tar',['-xf',archive,'-C',directory],{stdio:'inherit'});
  if (result.error || result.status !== 0) throw new Error('Git asset extraction failed for '+repository);
  for (const a of assets) {
    if (await digest(path.join(directory,a.path)) !== a.sha256) throw new Error('Git asset checksum mismatch: '+a.path);
  }
  return assets.length;
}
