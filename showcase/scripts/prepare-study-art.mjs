import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const [camera, chip, novel, icons] = ['camera', 'chip', 'novel', 'marks'].map(name =>
  fileURLToPath(new URL('../artwork/' + name + '.png', import.meta.url)));
const root = fileURLToPath(new URL('../public/showcase-assets/', import.meta.url));
const clear = { r: 0, g: 0, b: 0, alpha: 0 };
const dir = join(root, 'assemblies');
await mkdir(dir, { recursive: true });

async function cut(source, rectangle, edge) {
  const region = await sharp(source).extract(rectangle).png().toBuffer();
  const trimmed = await sharp(region).trim({ threshold: 8 }).png().toBuffer();
  return sharp(trimmed).resize(edge, edge, { fit: 'contain', background: clear }).png().toBuffer();
}

for (const [name, source, edges] of [
  ['camera', camera, [0, 854, 1585, 2172]],
  ['chip', chip, [0, 729, 1444, 2172]],
  ['novel', novel, [0, 724, 1448, 2172]],
]) {
  const { height } = await sharp(source).metadata();
  const edge = 600;
  const layers = await Promise.all(edges.slice(0, 3).map(async (left, i) => ({
    input: await cut(source, { left, top: 0, width: edges[i + 1] - left, height }, edge),
    left: i * edge, top: 0,
  })));
  const sheet = await sharp({ create: { width: edge * 3, height: edge, channels: 4, background: clear } })
    .composite(layers).png().toBuffer();
  for (const [suffix, width] of [['', 1800], ['-small', 960]]) {
    await sharp(sheet).resize({ width }).webp({ quality: 84, effort: 6 }).toFile(join(dir, name + suffix + '.webp'));
  }
  // Half the size for the same likeness. The WebP sheets remain for browsers without AVIF.
  for (const width of [960, 1320, 1800]) await sharp(sheet).resize({ width }).avif({ quality: 62, effort: 5 }).toFile(join(dir, `${name}-${width}.avif`));
}

// The order of the marks on the sheet. Only those on the site are exported.
const published = new Set(['icm-buddy', 'train-a-tiny-ai', 'ai-rover', 'novels-library', 'crosswinds-in-sapa']);
const names = ['icm-buddy', 'train-a-tiny-ai', 'ai-rover', 'classility', 'novels-library', 'crosswinds-in-sapa',
  'potionality', 'chip-challenge', 'silicon-self', 'age-of-war', 'nizam', 'tetris'];
for (const [i, name] of names.entries()) {
  if (!published.has(name)) continue;
  const size = 362;
  const input = await cut(icons, { left: i % 4 * size, top: Math.floor(i / 4) * size, width: size, height: size }, 180);
  await sharp(input).webp({ quality: 85 }).toFile(join(root, 'logos', name + '.webp'));
}
