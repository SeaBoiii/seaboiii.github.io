import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const base = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(base, 'public/showcase-assets/media');
await fs.mkdir(output, { recursive: true });
await sharp(path.join(base, '../img/a1e3m.jpg')).rotate().resize({ width: 750, withoutEnlargement: true }).webp({ quality: 86 }).toFile(path.join(output, 'portrait.webp'));
console.log('Prepared portrait.webp');
