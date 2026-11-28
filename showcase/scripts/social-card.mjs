import { chromium } from 'playwright';
import sharp from 'sharp';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const url = process.env.SCENE_URL || 'http://127.0.0.1:4326';
const browser = await chromium.launch({headless:true});
try {
  const page = await browser.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1});
  await page.goto(url,{waitUntil:'networkidle'});
  await page.addStyleTag({ content: `
    .site-header,.intro-actions,.study-gallery figcaption,.study-scrub { display:none!important; }
    html[data-page=home] .object-intro { height:630px; min-height:630px; padding:0; }
    .intro-spread { width:1104px; grid-template-columns:.8fr 1.2fr; gap:32px; }
    .intro-type h1 { font-size:88px; }
    .hero-role { font-size:20px!important; }
    .intro-summary { font-size:18px; }
    .study-frame { width:100%; }
  ` });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.querySelectorAll('.study-part img')].map(image => image.decode()));
  });
  await sharp(await page.screenshot()).jpeg({quality:88}).toFile(resolve(root,'public/showcase-assets/media/social-card.jpg'));
  console.log('Social card exported from the real portfolio typography and scene.');
} finally {await browser.close();}
