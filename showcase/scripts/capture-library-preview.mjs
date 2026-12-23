/** Refresh the project evidence from the actual current library entrance. */
import { chromium } from 'playwright';
import sharp from 'sharp';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = process.env.SITE_URL || 'http://127.0.0.1:4176';
const output = resolve(dirname(fileURLToPath(import.meta.url)), '../public/showcase-assets/media/novels-archive.webp');
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  await page.goto(base + '/novel/', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all([...document.images].filter(image => image.getBoundingClientRect().top < innerHeight).map(image => image.decode().catch(() => {}))));
  const screenshot = await page.screenshot();
  await sharp(screenshot).webp({ quality: 90 }).toFile(output);
  console.log('Updated novels-archive.webp from the current library at ' + base + '/novel/');
} finally {
  await browser.close();
}
