/** The link preview is a capture of the real opening, so it always matches the site. */
import { chromium } from 'playwright';
import sharp from 'sharp';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const base = process.env.SITE_URL || 'http://127.0.0.1:4176';
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: `
    .site-header, .hero .actions, .hero-summary, .object-label { display: none !important; }
    .hero.hero { height: 630px; min-height: 0; padding-block: 44px 34px; grid-template-columns: 300px 1fr; }
    .hero-role { margin: 0; font-size: 27px; }
    .hero-copy { padding-bottom: 14px; }
    .object.object { --unit: 7.5px; }
  ` });
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.querySelectorAll('.hero img')].map(image => image.decode())]));
  await sharp(await page.screenshot()).jpeg({ quality: 88 }).toFile(resolve(root, 'public/showcase-assets/media/social-card.jpg'));
  console.log('Social card exported from the opening at ' + base + '/');
} finally { await browser.close(); }
