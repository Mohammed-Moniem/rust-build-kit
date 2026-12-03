import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, open, readFile, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const speech = fileURLToPath(new URL('./', import.meta.url));
export const modelIds = ['0.6b', '1.7b'];
const cache = path.resolve(speech, '../.kit/speech/models');
const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));

function member(base, name) {
  if (!/^[\w.-]+(?:\/[\w.-]+)*$/.test(name) || name.split('/').some(p => p === '.' || p === '..')) {
    throw new Error('Invalid asset path: ' + name);
  }
  return path.join(base, name);
}

async function checked(files, entry, destination) {
  const hash = createHash('sha256');
  let length = 0;
  for (const file of files) {
    for await (const data of createReadStream(file)) {
      length += data.length;
      hash.update(data);
      if (destination) await destination.writeFile(data);
    }
  }
  if (length !== entry.bytes || hash.digest('hex') !== entry.sha256) {
    const error = new Error('SHA-256 or size mismatch in ' + entry.path + '. Restore the asset from the same main checkout.');
    error.code = 'SPEECH_CHECKSUM';
    throw error;
  }
}

async function assemble(dir, entry, parts) {
  const target = member(dir, entry.sha256 + '-' + path.basename(entry.path));
  try {
    await stat(target);
    await checked([target], entry);
    return target;
  } catch (error) {
    if (!['ENOENT', 'SPEECH_CHECKSUM'].includes(error.code)) throw error;
  }
  await mkdir(dir, {recursive: true});
  const temp = target + '.' + randomUUID() + '.tmp';
  const out = await open(temp, 'wx');
  try {
    try { await checked(parts, entry, out); } finally { await out.close(); }
    try { await rename(temp, target); }
    catch (error) {
      if (!['EEXIST','EPERM','EACCES'].includes(error.code)) throw error;
      await checked([target], entry);
    }
  } finally { await rm(temp, {force: true}); }
  return target;
}

export async function modelFiles(id, verifyOnly = false) {
  if (!modelIds.includes(id)) throw new Error('Choose 0.6b or 1.7b.');
  const dir = path.join(speech, 'models', id);
  const manifest = await readJson(path.join(dir, 'manifest.json'));
  const required = ['conv_frontend.onnx', 'encoder.int8.onnx', 'decoder.int8.onnx',
                    'tokenizer/merges.txt', 'tokenizer/vocab.json', 'tokenizer/tokenizer_config.json'];
  if (manifest.id !== id || manifest.files.length !== required.length ||
      !required.every(name => manifest.files.some(entry => entry.path === name && entry.parts.length))) {
    throw new Error('Incomplete inventory for model ' + id);
  }
  const files = {};
  for (const entry of manifest.files) {
    const parts = entry.parts.map(p => member(dir, p));
    if (verifyOnly || parts.length === 1) {
      await checked(parts, entry);
      files[entry.path] = parts[0];
    } else {
      files[entry.path] = await assemble(path.join(cache, id), entry, parts);
    }
  }
  return files;
}

export async function runtimeFiles(platform) {
  const manifest = await readJson(path.join(speech, 'runtime', 'manifest.json'));
  const runtime = manifest.platforms[platform];
  if (!runtime) throw new Error('No packaged speech runtime for ' + platform);
  const base = path.join(speech, 'runtime', platform);
  for (const entry of runtime.files) await checked([member(base,entry.path)],entry);
  return member(base, runtime.program);
}

export async function verifySpeech() {
  for (const id of modelIds) await modelFiles(id, true);
  const manifest = await readJson(path.join(speech, 'runtime', 'manifest.json'));
  for (const platform of Object.keys(manifest.platforms)) await runtimeFiles(platform);
  await checked([path.join(speech, 'sample/jfk.wav')], manifest.sample);
  console.log('Verified both Qwen3-ASR models, tokenizers, all CPU runtimes and the test recording.');
}
