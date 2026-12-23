/**
 * Prepares the Crosswinds in Sapa section from the game itself.
 *   node scripts/prepare-crosswinds-art.mjs
 * CROSSWINDS_URL can point at a local copy of the game. The default is the published one.
 */
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';

const base = (process.env.CROSSWINDS_URL || 'https://seaboiii.github.io/visual_novel').replace(/\/$/, '');
const output = resolve(dirname(fileURLToPath(import.meta.url)), '../public/showcase-assets/crosswinds');
await mkdir(output, { recursive: true });
const save = (image, name, options) => image.webp({ quality: 80, effort: 6, ...options }).toFile(resolve(output, name + '.webp'));

const browser = await chromium.launch(process.env.HTTPS_PROXY && base.startsWith('https') ? { proxy: { server: process.env.HTTPS_PROXY } } : {});
const get = async path => {
  const response = await browser.contexts()[0].request.get(`${base}/${path}`);
  if (!response.ok()) throw new Error(`${path}: ${response.status()}`);
  return response.body();
};

/** The title screen's picture, arranged by the game for a box of this size, less some sky. */
async function cast(name, width, height, scale, finalWidth, sky = 0) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: scale, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: `
    #stage { inset: 0 auto auto 0 !important; width: ${width}px !important; height: ${height}px !important; }
    .title__name { top: 0 !important; height: ${Math.round(height * 0.05)}px; font-size: 0 !important; }
    .title__band, .chips { visibility: hidden; }` });
  await page.waitForTimeout(1500);
  await page.evaluate(() => Promise.all([...document.images].map(image => image.decode().catch(() => {}))));
  const picture = await page.locator('#stage').screenshot();
  const cropped = await sharp(picture).extract({ left: 0, top: sky * scale, width: width * scale, height: (height - sky) * scale }).toBuffer();
  await save(sharp(cropped).resize({ width: finalWidth }), name, { quality: 82 });
  await sharp(cropped).resize({ width: finalWidth }).avif({ quality: 60, effort: 5 }).toFile(resolve(output, name + '.avif'));
  await context.close();
}

/** The scene editor, showing its map of the story. */
async function editor() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(base + '/editor.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await save(sharp(await page.screenshot()).resize({ width: 1440 }), 'editor', { quality: 84 });
  await context.close();
}

/** One place, cut for wide screens and for phones. */
async function place(id, name) {
  const painting = await get(`assets/art/places/${id}.webp`);
  await save(sharp(painting).extract({ left: 0, top: 60, width: 1536, height: 800 }), name);
  await save(sharp(painting).extract({ left: 306, top: 0, width: 924, height: 1024 }).resize({ width: 820 }), name + '-tall');
}

/** Dasha, and the expressions this scene needs: three to a row. */
async function dasha() {
  await save(sharp(await get('assets/art/people/dasha.webp')).extract({ left: 0, top: 0, width: 1024, height: 1050 }), 'dasha', { quality: 84 });
  const sheet = await get('assets/art/people/dasha-faces.webp');
  const [width, height] = [200, 281];
  const order = ['neutral', 'warm', 'laugh', 'amused', 'guarded', 'hurt', 'tired', 'serious', 'surprised', 'away', 'soft', 'blink'];
  const faces = await Promise.all(['soft', 'surprised', 'laugh', 'away', 'warm', 'blink'].map(async (face, index) => {
    const at = order.indexOf(face);
    return { input: await sharp(sheet).extract({ left: at % 4 * width, top: Math.floor(at / 4) * height, width, height }).png().toBuffer(), left: index % 3 * width, top: Math.floor(index / 3) * height };
  }));
  await save(sharp({ create: { width: width * 3, height: height * 2, channels: 4, background: '#0000' } }).composite(faces), 'dasha-faces', { quality: 86 });
}

/** Six of the places, three to a row. */
async function places() {
  const [width, height, gap] = [500, 333, 12];
  const tiles = await Promise.all(['preschool_evening', 'busstop', 'gala', 'hawker', 'seoul', 'airport'].map(async (id, index) => ({
    input: await sharp(await get(`assets/art/places/${id}.webp`)).resize({ width, height }).png().toBuffer(),
    left: index % 3 * (width + gap), top: Math.floor(index / 3) * (height + gap),
  })));
  await save(sharp({ create: { width: width * 3 + gap * 2, height: height * 2 + gap, channels: 4, background: '#0000' } }).composite(tiles), 'places', { quality: 78 });
}

try {
  await browser.newContext();
  await Promise.all([
    cast('cast', 1240, 560, 2, 1760), cast('cast-tall', 390, 540, 3, 1000, 120), editor(),
    place('pass', 'pass'), place('pass_clear', 'valley'), dasha(), places(),
  ]);
  console.log('Prepared ' + output);
} finally {
  await browser.close();
}
