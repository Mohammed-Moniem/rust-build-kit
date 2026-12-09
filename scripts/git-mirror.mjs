import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, mkdtemp, open, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';

export function localGit(args) {
  const env = {...process.env, GIT_ALLOW_PROTOCOL: 'file', GIT_LFS_SKIP_SMUDGE: '1', GIT_TERMINAL_PROMPT: '0'};
  const result = spawnSync('git', args, {env, stdio: 'inherit'});
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('Local Git command failed: ' + args[0]);
}

export async function ensureGitMirror(root, mirror) {
  const dir = path.join(root, '.kit', 'workspace-dependencies', 'git');
  // A kit upgrade can add pins to a repository already cached on the laptop.
  const bare = path.join(dir, mirror.name + '-' + mirror.sha256.slice(0, 16) + '.git');
  try {
    await stat(path.join(bare, 'HEAD'));
    return bare;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  await mkdir(dir, {recursive: true});
  const tmp = await mkdtemp(path.join(dir, 'mirror-'));
  try {
    const bundle = path.join(tmp, 'source.bundle');
    const output = await open(bundle, 'wx');
    const hash = createHash('sha256');
    let bytes = 0;
    try {
      for (const file of mirror.files) {
        for await (const chunk of createReadStream(path.join(root, file))) {
          hash.update(chunk);
          bytes += chunk.length;
          await output.writeFile(chunk);
        }
      }
    } finally {
      await output.close();
    }
    if (bytes !== mirror.bytes || hash.digest('hex') !== mirror.sha256) {
      throw new Error('Damaged Git bundle: ' + mirror.name);
    }
    const repo = path.join(tmp, 'repo.git');
    localGit(['clone', '--mirror', bundle, repo]);
    for (const sha of mirror.commits) localGit(['--git-dir', repo, 'cat-file', '-e', sha + '^{commit}']);
    try {
      await rename(repo, bare);
    } catch (error) {
      if (!['EEXIST','ENOTEMPTY','EPERM','EACCES'].includes(error.code)) throw error;
      await stat(path.join(bare, 'HEAD')); // Another invocation installed the same verified bundle.
    }
    return bare;
  } finally {
    await rm(tmp, {recursive: true, force: true});
  }
}
