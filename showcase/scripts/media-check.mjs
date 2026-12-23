import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ffmpeg from 'ffmpeg-static';
import { spawn } from 'node:child_process';
const base = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assets = path.join(base, 'public/showcase-assets');
async function run(args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpeg, ['-hide_banner', '-loglevel', 'error', ...args], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = ''; proc.stderr.on('data', (c) => { stderr += c; });
    proc.on('error', reject);
    proc.on('exit', (code) => code === 0 ? resolve() : reject(new Error(stderr)));
  });
}
await fs.mkdir(path.join(base, 'qa'), { recursive: true });
const results = [];
for (const directory of ['media', 'studies']) {
  const dir = path.join(assets, directory);
  const clips = (await fs.readdir(dir).catch(() => [])).filter(file => /\.(mp4|webm)$/.test(file));
  for (const file of clips) {
    const source = path.join(dir, file);
    await run(['-i', source, '-f', 'null', '-']);
    results.push({ file: directory === 'media' ? file : directory + '/' + file, bytes: (await fs.stat(source)).size, full_decode: 'passed' });
  }
}
await fs.writeFile(path.join(base, 'qa/media-verification.json'), JSON.stringify({ date: new Date().toISOString().slice(0, 10), results }, null, 2) + '\n');
console.log(JSON.stringify(results));
