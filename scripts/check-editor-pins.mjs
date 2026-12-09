import { digest } from './git-assets.mjs';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const pins = (await readFile(path.join(root, 'checks/editor-pins.txt'), 'utf8')).trim().split('\n');
const registry = JSON.parse(await readFile(path.join(root, 'registry/inventory.json'), 'utf8'));
const temp = await mkdtemp(path.join(tmpdir(), 'editor-pins-'));
const samples = {
  'craft-libs': ['craft-docpath', '0.1.0'],
  'egui': ['epaint_default_fonts', '0.37.0'],
  'winprint.rs': ['craft-winprint-gdi', '0.1.0']
};

function lockRecord(name, version, source, dependencies = [], checksum) {
  const lines = ['[[package]]', 'name = '+JSON.stringify(name), 'version = '+JSON.stringify(version)];
  if (source) lines.push('source = '+JSON.stringify(source));
  if (checksum) lines.push('checksum = '+JSON.stringify(checksum));
  if (dependencies.length) lines.push('dependencies = '+JSON.stringify(dependencies));
  return lines.join('\n') + '\n';
}

try {
  await mkdir(path.join(temp, 'src'));
  await writeFile(path.join(temp, 'src', 'lib.rs'), '');
  for (const row of pins) {
    const [repo, sha] = row.trim().split(/\s+/);
    const [name, version] = samples[repo];
    const url = 'https://github.com/storytold/'+repo;
    const manifest = '[package]\nname = "editor-pin-check"\nversion = "0.1.0"\nedition = "2024"\n\n[dependencies]\n' +
      name + ' = { git = "' + url + '", rev = "' + sha + '" }\n';
    await writeFile(path.join(temp, 'Cargo.toml'), manifest);
    const windows = name === 'craft-winprint-gdi';
    const records = [
      lockRecord('editor-pin-check', '0.1.0', null, [name]),
      lockRecord(name, version, 'git+'+url+'?rev='+sha+'#'+sha, windows ? ['windows-sys'] : [])
    ];
    if (windows) {
      for (const [dep, ver, children] of [['windows-sys','0.61.2',['windows-link']], ['windows-link','0.2.1',[]]]) {
        const crate = registry.find(item => item.name === dep && item.version === ver);
        records.push(lockRecord(dep, ver, 'registry+https://github.com/rust-lang/crates.io-index', children, crate.sha256));
      }
    }
    await writeFile(path.join(temp, 'Cargo.lock'), 'version = 4\n\n'+records.join('\n'));
    console.log('Building '+name+' from '+repo+'@'+sha);
    const result = spawnSync(process.execPath, [path.join(root,'scripts/workspace.mjs'), 'build', temp], {stdio:'inherit'});
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error('Failed to build '+repo+'@'+sha);
    if (repo === 'egui') {
      const tree = path.join(temp, 'egui-source');
      const restore = spawnSync(process.execPath, [path.join(root,'scripts/restore-source.mjs'), repo, sha, tree], {stdio:'inherit'});
      if (restore.error) throw restore.error;
      if (restore.status !== 0) throw new Error('Failed to restore egui source');
      const lfs = JSON.parse(await readFile(path.join(root, 'registry/lfs.json'), 'utf8'));
      for (const asset of lfs.files) {
        if (await digest(path.join(tree, asset.path)) !== asset.sha256) throw new Error('Missing egui asset: '+asset.path);
      }
    }
  }
  console.log('Built a representative library from each of the '+pins.length+' editor pins.');
} finally {
  await rm(temp, {recursive:true, force:true});
}
