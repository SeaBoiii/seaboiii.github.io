/** Posters photographed from the real projects in use. No simulated project screenshots. */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';
const base = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const media = path.join(base, 'public/showcase-assets/media');
const browser = await chromium.launch({ headless: true });
async function visit(name, url, action) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  await action(page);
  await context.close();
  console.log(JSON.stringify({ name, source: url, file: `${name}.webp` }));
}
async function poster(page, name) {
  const png = await page.screenshot();
  await sharp(png).webp({ quality: 86 }).toFile(path.join(media, `${name}.webp`));
}
try {
  const names = process.argv.slice(2);
  if (!names.length || names.includes('rover')) await visit('rover', 'https://seaboiii.github.io/amd_robotics/', async (page) => {
    await page.waitForTimeout(1200);
    await page.getByRole('button', { name: /start new mission/i }).click();
    await page.getByPlaceholder('e.g. Circuit Breakers').pressSequentially('Curiosity Crew', { delay: 70 });
    await page.getByRole('button', { name: /create team and enter/i }).click();
    await page.waitForTimeout(1300);
    await page.getByRole('button', { name: /first movement/i }).click();
    await page.getByRole('button', { name: /understood/i }).click();
    await page.waitForTimeout(1400);
    await poster(page, 'rover');
    await page.getByRole('button', { name: /edit program/i }).click();
    await page.waitForTimeout(1500);
    await page.getByRole('spinbutton', { name: /speed percent/i }).fill('55');
    await page.waitForTimeout(1600);
    await page.getByRole('button', { name: /run in simulator/i }).click();
    await page.getByRole('button', { name: /understood/i }).waitFor({ state: 'visible' });
    await page.getByRole('button', { name: /understood/i }).click();
    await page.getByRole('button', { name: /^▶ Run$/ }).click();
    await page.waitForTimeout(9000);
    const pause = page.getByRole('button', { name: /pause/i });
    if (await pause.count()) await pause.click();
    await page.waitForTimeout(1500);
  });
  if (!names.length || names.includes('tiny-ai')) await visit('tiny-ai', process.env.TINY_AI_CAPTURE_URL || 'http://127.0.0.1:4188', async (page) => {
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: /start training/i }).click();
    await page.waitForTimeout(1000);
    await page.getByRole('button', { name: /color mixer lab/i }).click();
    await page.waitForTimeout(1100);
    const colors = [['Reds', [255, 0, 0]], ['Greens', [0, 255, 0]], ['Blues', [0, 0, 255]], ['Yellows', [255, 255, 0]]];
    for (const [label, values] of colors) {
      await page.getByRole('radio', { name: new RegExp(label) }).click();
      const sliders = page.getByRole('slider');
      for (let sample = 0; sample < 2; sample++) {
        // The original application resets sliders after each example.
        for (let j = 0; j < 3; j++) await sliders.nth(j).press(values[j] === 255 ? 'End' : 'Home');
        if (sample) await sliders.nth(values[0] === 255 ? 0 : values[1] === 255 ? 1 : 2).press('ArrowLeft');
        await page.waitForTimeout(400);
        await page.getByRole('button', { name: /add example/i }).click();
        await page.waitForTimeout(300);
      }
    }
    await poster(page, 'tiny-ai');
    await page.getByRole('button', { name: /train tiny ai/i }).click();
    await page.getByRole('heading', { name: /test your tiny ai/i }).waitFor();
    await page.waitForTimeout(500);
    console.log(JSON.stringify({ tiny_test_buttons: await page.getByRole('button').allTextContents() }));
    const sliders = page.getByRole('slider');
    for (let j = 0; j < 3; j++) await sliders.nth(j).press(j === 2 ? 'End' : 'Home');
    const predict = page.getByRole('button', { name: /ask the ai/i });
    await predict.first().click();
    await page.waitForTimeout(3500);
    await poster(page, 'tiny-ai');
  });
} finally { await browser.close(); }
