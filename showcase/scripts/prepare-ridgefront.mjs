/**
 * Packs the parts of Ridgefront this portfolio shows, straight from the game's own files.
 *
 *   node scripts/prepare-ridgefront.mjs ../../ridgefront
 *
 * It writes public/showcase-assets/ridgefront/:
 *   engine.js       the game's simulation and renderer, bundled and unchanged
 *   assets/art/     the backdrops, strongholds and scenery the three battles load
 *   *.webp          pictures the engine draws of those battles, the soldiers' portraits,
 *                   and a few of the game's own pictures for the case study
 *   source.json     the commit it all came from
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { battles, units } from '../src/scripts/ridgefront-battles.ts';

const game = path.resolve(process.argv[2] ?? process.env.RIDGEFRONT ?? '../../ridgefront');
const out = fileURLToPath(new URL('../public/showcase-assets/ridgefront/', import.meta.url));
const logo = fileURLToPath(new URL('../public/showcase-assets/logos/ridgefront.webp', import.meta.url));
await fs.access(path.join(game, 'src/sim/game.mjs'));
await fs.rm(out, { recursive: true, force: true });
await fs.mkdir(path.join(out, 'assets/art'), { recursive: true });

await build({
  stdin: {
    resolveDir: game,
    contents: `
      export { Game } from './src/sim/game.mjs';
      export { Renderer } from './src/render/renderer.mjs';
      export { Governor, STEPS } from './src/render/quality.mjs';
      export { drawPortrait } from './src/render/rig.mjs';
      export { UNITS } from './src/data.mjs';`,
  },
  outfile: path.join(out, 'engine.js'), bundle: true, minify: true, format: 'esm', target: 'es2022', charset: 'utf8', logLevel: 'error',
  // The game finds its art two folders above its renderer. Here that is beside this file.
  define: { 'import.meta.url': '__renderer' },
  banner: { js: "/* Ridgefront, https://github.com/SeaBoiii/ridgefront */\nconst __renderer=new URL('./src/render/',import.meta.url).href;" },
});

// Serve the bundle over the game's own files, and note which pictures the battles ask for.
const asked = new Set();
const types = { '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2', '.html': 'text/html' };
const page404 = '<!doctype html><title>Ridgefront</title><body style="margin:0">';
const server = http.createServer(async (request, response) => {
  const name = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  if (name === '/') return response.writeHead(200, { 'content-type': 'text/html' }).end(page404);
  const file = name === '/engine.js' ? path.join(out, 'engine.js') : path.join(game, path.normalize(name));
  try {
    const body = await fs.readFile(file);
    if (name.startsWith('/assets/art/')) asked.add(name.slice(1));
    response.writeHead(200, { 'content-type': types[path.extname(name)] ?? 'application/octet-stream' }).end(body);
  } catch { response.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on('pageerror', error => { throw error; });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);

  /** Stages two armies meeting in the open on a battle's own field, and returns the picture. */
  const shoot = (battle, scene) => page.evaluate(async ({ battle, scene }) => {
    const { Game, Renderer, STEPS } = await import('/engine.js');
    const font = new FontFace('Reem Kufi', 'url(/assets/fonts/reem-kufi-latin.woff2)', { weight: '400 700' });
    document.fonts.add(await font.load());
    document.body.innerHTML = '<div style="position:relative;width:1056px;height:480px"><canvas style="width:100%;height:100%;display:block"></canvas></div>';
    Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true });
    const canvas = document.querySelector('canvas');
    const renderer = new Renderer(canvas);
    renderer.drawBars = () => {};
    Object.assign(renderer.settings, { gore: false, markers: false, status: false });
    await renderer.ensure(battle.map, battle.faction);
    const level = { ...battle.level, width: 3400, allies: [], player: { ...battle.level.player, start: [], miners: 0 }, enemy: { ...battle.level.enemy, passive: true, start: [], script: [], miners: 0 } };
    const game = new Game({ mode: 'drill', levelDef: level, seed: scene.seed });
    renderer.setGame(game, { attract: true });
    const middle = 1140;
    scene.player.forEach(([type, back]) => game.spawn('player', type, middle - back));
    scene.enemy.forEach(([type, back]) => game.spawn('enemy', type, middle + back));
    game.setStance('player', 'attack');
    game.setStance('enemy', 'attack');
    const paint = full => {
      renderer.setQuality(STEPS[full ? 0 : 4], full);
      renderer.cam.x = renderer.cam.target = middle + (scene.shift ?? 0) - renderer.view.w / 2;
      renderer.attractFocus = middle + (scene.shift ?? 0); renderer.attractHold = 9; renderer.cam.v = 0;
      renderer.render(game, 1 / 60, {});
    };
    renderer.resize();
    // A light picture while they close, so dust and falling men are where they should be; then the real one.
    while (game.time < scene.at) {
      game.tick(1 / 60);
      renderer.handleEvents(game.drainEvents());
      paint(game.time > scene.at - .12);
    }
    await new Promise(resolve => setTimeout(resolve, 500));
    paint(true);
    const flat = document.createElement('canvas');
    flat.width = canvas.width; flat.height = canvas.height;
    const context = flat.getContext('2d');
    for (const layer of document.querySelectorAll('canvas')) if (!layer.hidden && !layer.classList.contains('under-gl')) context.drawImage(layer, 0, 0, flat.width, flat.height);
    return flat.toDataURL('image/png').split(',')[1];
  }, { battle: JSON.parse(JSON.stringify(battle)), scene });

  const line = (types, from, step) => types.map((type, index) => [type, from + index * step]);
  const player = [...line(['shield', 'blade', 'shield', 'blade', 'blade', 'shield', 'blade', 'blade'], 40, 24), ...line(['lancer', 'lancer'], 150, 90), ...line(['archer', 'archer', 'archer', 'archer', 'storm'], 205, 36)];
  const scenes = {
    ctesiphon: { at: 1.9, seed: 5, shift: 20, player, enemy: [['elephant', 120], ...line(['shield', 'blade', 'blade', 'shield', 'blade'], 50, 34), ['lancer', 260], ['lancer', 330], ['elephant', 400], ...line(['archer', 'archer', 'archer', 'archer'], 230, 36)] },
    embers: { at: 1.9, seed: 5, shift: 20, player, enemy: [['warlord', 130], ...line(['shield', 'blade', 'blade', 'blade', 'shield'], 50, 38), ['storm', 250], ['brute', 330], ['storm', 380], ['lancer', 400], ...line(['archer', 'archer', 'archer'], 230, 40)] },
    snows: { at: 1.7, seed: 5, shift: 20, player, enemy: [...line(['lancer', 'lancer', 'lancer'], 110, 84), ...line(['shield', 'shield', 'blade', 'shield', 'blade', 'shield'], 50, 34), ...line(['archer', 'archer', 'archer', 'archer'], 230, 38)] },
  };
  for (const battle of battles) {
    const png = Buffer.from(await shoot(battle, scenes[battle.id]), 'base64');
    const poster = sharp(png).extract({ left: 176, top: 110, width: 1760, height: 800 });
    await poster.clone().webp({ quality: 82, effort: 6 }).toFile(path.join(out, `${battle.id}.webp`));
    await poster.clone().avif({ quality: 60, effort: 5 }).toFile(path.join(out, `${battle.id}.avif`));
    await sharp(png).extract({ left: 556, top: 400, width: 1000, height: 480 }).resize(420).webp({ quality: 78 }).toFile(path.join(out, `${battle.id}-small.webp`));
  }

  // Play a little of each battle, to learn which pictures it asks for.
  await page.evaluate(async list => {
    const { Game, Renderer } = await import('/engine.js');
    for (const battle of list) {
      const renderer = new Renderer(document.querySelector('canvas'));
      await renderer.ensure(battle.map, battle.faction);
      const game = new Game({ mode: 'drill', levelDef: battle.level, seed: 1 });
      renderer.resize();
      renderer.setGame(game);
      for (let x = 0; x < game.width; x += 200) { renderer.cam.x = renderer.cam.target = x; renderer.render(game, 1 / 60, {}); }
    }
    await new Promise(resolve => setTimeout(resolve, 600));
  }, JSON.parse(JSON.stringify(battles)));

  // The four soldiers on the cards, drawn by the game.
  for (const unit of units) {
    const png = await page.evaluate(async id => {
      const { drawPortrait, UNITS } = await import('/engine.js');
      const canvas = document.createElement('canvas');
      canvas.width = 192; canvas.height = 192;
      const context = canvas.getContext('2d');
      context.setTransform(2, 0, 0, 2, 0, 0);
      drawPortrait(context, id, 'player', 96, 96, UNITS[id], null, true);
      return canvas.toDataURL('image/png').split(',')[1];
    }, unit.id);
    await sharp(Buffer.from(png, 'base64')).webp({ quality: 88, alphaQuality: 90 }).toFile(path.join(out, `unit-${unit.id}.webp`));
  }

  // Working stages of the gold and the strongholds load as a battle goes on: ask for them all.
  const styles = [...new Set([...asked].map(name => name.match(/deposits\/(\w+)-/)?.[1]).filter(Boolean))];
  for (const style of styles) for (const stage of ['full', 'worked', 'spent']) asked.add(`assets/art/deposits/${style}-${stage}.webp`);
} finally { await browser.close(); server.close(); }

for (const name of asked) {
  await fs.mkdir(path.dirname(path.join(out, name)), { recursive: true });
  await fs.copyFile(path.join(game, name), path.join(out, name));
}
await fs.copyFile(path.join(game, 'assets/fonts/reem-kufi-latin.woff2'), path.join(out, 'reem-kufi-latin.woff2'));
await fs.copyFile(path.join(game, 'assets/fonts/OFL.txt'), path.join(out, 'reem-kufi-OFL.txt'));
const lettering = sharp(path.join(game, 'assets/art/logo.webp')).resize({ width: 820 });
await lettering.clone().webp({ quality: 88 }).toFile(path.join(out, 'logo.webp'));
await lettering.clone().avif({ quality: 62, effort: 5 }).toFile(path.join(out, 'logo.avif'));
for (const name of ['army', 'ui-campaign', 'ui-chronicle']) await fs.copyFile(path.join(game, `docs/readme/${name}.webp`), path.join(out, `${name}.webp`));
const acts = await Promise.all(['act-5-nahavand', 'act-6-nile', 'act-7-west', 'act-8-oxus'].map(name => sharp(path.join(game, `docs/readme/${name}.webp`)).resize(796, 322, { fit: 'cover' }).toBuffer()));
await sharp({ create: { width: 1600, height: 652, channels: 3, background: '#17120d' } })
  .composite(acts.map((input, index) => ({ input, left: (index % 2) * 804, top: Math.floor(index / 2) * 330 }))).webp({ quality: 82 }).toFile(path.join(out, 'acts.webp'));

// The app's medallion, cut from its dark square, stands with the other projects' marks.
const round = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><circle cx="256" cy="252" r="187.5" fill="#fff"/></svg>');
await sharp(await sharp(path.join(game, 'assets/icons/icon-512.png')).ensureAlpha().composite([{ input: round, blend: 'dest-in' }]).png().toBuffer())
  .extract({ left: 67, top: 63, width: 378, height: 378 }).resize(180).webp({ quality: 90, alphaQuality: 95 }).toFile(logo);

const commit = execFileSync('git', ['-C', game, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
await fs.writeFile(path.join(out, 'source.json'), JSON.stringify({ repository: 'https://github.com/SeaBoiii/ridgefront', commit }, null, 2) + '\n');
let total = 0;
for (const entry of await fs.readdir(out, { recursive: true, withFileTypes: true })) if (entry.isFile()) total += (await fs.stat(path.join(entry.parentPath, entry.name))).size;
console.log(`Ridgefront ${commit.slice(0, 7)}: ${asked.size} pictures and the engine, ${(total / 1e6).toFixed(1)} MB.`);
