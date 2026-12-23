import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// SITE_URL selects the assembled preview. QA_SCOPE=portfolio permits dev smoke QA.
// QA_GROUPS is an optional comma-separated list of group-name substrings.
// Every group has its own browser context, so QA_WORKERS of them run side by side.
const base = (process.env.SITE_URL || 'http://127.0.0.1:4174').replace(/\/$/, '');
const portfolioOnly = process.env.QA_SCOPE === 'portfolio';
const workers = Math.max(1, Number(process.env.QA_WORKERS) || 3);
const groupFilter = (process.env.QA_GROUPS || '').split(',').map(value => value.trim().toLowerCase()).filter(Boolean);
const output = resolve(dirname(fileURLToPath(import.meta.url)), 'artifacts');
await mkdir(output, { recursive: true });
const projects = ['icm-buddy','ridgefront','ai-rover','train-a-tiny-ai','crosswinds-in-sapa'];
const cases = [...projects,'novels-library'];
const retired = ['classility','potionality','chip-challenge','silicon-self','age-of-war','nizam','tetris'];
const size = { width:1440, height:900 };
const report = { url:base, scope:portfolioOnly ? 'portfolio':'assembled', checks:[], failures:[], groups:[], skipped:[], pageErrors:[], accessibility:[], measurements:{}, screenshots:[] };
const queue = [];
const browser = await chromium.launch({ headless:true });

function check(pass,label,detail) {
  report.checks.push({ label, pass:!!pass, ...(detail === undefined ? {} : { detail }) });
  if (!pass) report.failures.push(label);
}
/** Queue a group. It receives a fresh page, and newPage() for any further contexts. */
function group(name,action) {
  if(groupFilter.length && !groupFilter.some(value => name.toLowerCase().includes(value))) {
    report.skipped.push(name + ': QA_GROUPS filter');
    return;
  }
  queue.push(async () => {
    const contexts = [];
    const newPage = async (options = {},init) => {
      const context = await browser.newContext({ viewport:size,...options });
      contexts.push(context);
      if(init) await context.addInitScript(init);
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      page.on('pageerror',error => report.pageErrors.push({ group:name,url:page.url(),message:error.message }));
      return { context,page };
    };
    const started = Date.now();
    const labels = [];
    const before = report.failures.length;
    console.log('Checking: '+name);
    try { await action({ ...await newPage(),newPage }); } catch(error) { labels.push(error.message); check(false,name + ': ' + error.message); }
    for(const context of contexts) await context.close().catch(() => {});
    report.groups.push({ name,completed:!labels.length,failuresWhileRunning:report.failures.length-before,milliseconds:Date.now()-started });
  });
}
const frames = (page,count = 2) => page.evaluate(async count => { for(let i=0;i<count;i++) await new Promise(requestAnimationFrame); },count);
async function home(page,hash = '') {
  const response = await page.goto(base + '/' + hash,{ waitUntil:'load' });
  await page.waitForSelector('html[data-ready="true"]',{ state:'attached' });
  await page.evaluate(() => document.fonts.ready);
  await frames(page);
  return response;
}
/** Bring an element just below the header, without the smooth scroll. */
async function reveal(page,selector,offset = 80) {
  await page.evaluate(({ selector,offset }) => scrollTo({ top:document.querySelector(selector).getBoundingClientRect().top+scrollY-offset,behavior:'instant' }),{ selector,offset });
  await frames(page,3);
}
async function screenshot(page,name) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path:resolve(output,name + '.png'),animations:'disabled' });
  report.screenshots.push(name + '.png');
}
/** click() scrolls a sticky control's original box into view first, so press what is on screen. */
async function press(page,selector) {
  const box = await page.locator(selector).boundingBox();
  await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
}
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
async function axe(page,label) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
  const violations = result.violations.map(({ id,impact,description,nodes }) => ({ id,impact,description,elements:nodes.map(node => ({ target:node.target,summary:node.failureSummary })) }));
  report.accessibility.push({ label,violations });
  check(!violations.length,label + ' has no WCAG A/AA violations',violations);
}
const openness = (page,selector) => page.locator(selector).evaluate(element => Number(getComputedStyle(element).getPropertyValue('--open')));

try {
  group('Homepage content, selection and media',async ({ page,context }) => {
    const response = await home(page);
    check(response.status() === 200 && (await page.title()).includes('Aleem Siddique'),'Portfolio is served directly at root');
    check(await page.locator('h1').count() === 1 && (await page.locator('h1').textContent()).trim() === 'Aleem Siddique' && /Product Development Engineer at AMD/.test(await page.locator('.hero-role').textContent()),'Homepage has one clear introduction');
    const listed = await page.locator('#work article').evaluateAll(items => items.map(item => item.id));
    check(listed.join() === projects.join(),'Exactly the five selected projects are shown, in order',listed);
    for(const slug of projects) {
      const article = page.locator('#'+slug);
      check((await article.locator('.project-summary').innerText()).length > 40 && (await article.locator('.project-part').innerText()).length > 40,'Summary and contribution are readable without opening anything: '+slug);
      check(await article.locator('a[href="/work/'+slug+'/"]').count() === 1,'One link to the case study: '+slug);
    }
    const career = await page.locator('#experience').innerText();
    check(career.includes('helped my team') && career.includes('test time') && career.includes('2024'),'Career credits the machine-learning contribution and dates the recognition');
    const novels = (await readdir(resolve(dirname(fileURLToPath(import.meta.url)), '../../novel'), { withFileTypes:true })).filter(entry => entry.isDirectory()).length;
    check((await page.locator('.object-book .object-label').innerText()).startsWith(novels+' ') && (await page.locator('.fiction-heading p').innerText()).includes(String(novels)),'The novel count matches the library',novels);
    const ids = await page.locator('[id]').evaluateAll(elements => elements.map(element => element.id));
    check(ids.length === new Set(ids).size,'Homepage has unique HTML IDs');
    const assets = await page.locator('main img,main source').evaluateAll(elements => elements.flatMap(element => [element.getAttribute('src'),...(element.getAttribute('srcset') || '').split(',').map(item => item.trim().split(/\s+/)[0])]).filter(src => src?.startsWith('/')));
    const links = await page.locator('main a[href^="/"],header a[href^="/"],footer a[href^="/"]').evaluateAll(elements => elements.map(element => element.getAttribute('href').split('#')[0]));
    const broken = [];
    for(const path of new Set([...assets,...(portfolioOnly ? links.filter(link => !link.startsWith('/novel')) : links)])) if((await context.request.get(base+path)).status() !== 200) broken.push(path);
    check(!broken.length,'Every homepage image and internal link resolves',broken);
    await screenshot(page,'desktop-hero');
  });

  group('Objects: closed fit, hover and navigation',async ({ page }) => {
    await home(page);
    await page.waitForTimeout(1600);
    check(await openness(page,'.object-camera .assembly') === 0,'The camera rests assembled');
    // Measured on the artwork: the mount ring spans 40.8% onwards of the body and is centred at 57.5% of its height.
    const seat = await page.locator('.object-camera .assembly').evaluate(element => {
      const box = element.getBoundingClientRect();
      const part = index => { const p = element.querySelector('[data-part="'+index+'"]'); const r = p.getBoundingClientRect(); return { x:(r.left+r.width/2-box.left)/box.width,y:(r.top+r.height/2-box.top)/box.height,w:p.offsetWidth/box.width }; };
      const barrel = part(1), glass = part(2);
      return { barrelLeft:barrel.x-barrel.w/2,ringLeft:.408,rimY:barrel.y+barrel.w*(.497-.5),ringY:.575,glassGap:Math.hypot(glass.x-(barrel.x+barrel.w*.275),glass.y-(barrel.y+barrel.w*.042)) };
    });
    check(Math.abs(seat.barrelLeft-seat.ringLeft) < .03 && Math.abs(seat.rimY-seat.ringY) < .03,'The lens is seated on the mount',seat);
    check(seat.glassGap < .03,'The front glass sits in the lens opening',seat);
    await page.hover('.object-camera');
    await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.object-camera .assembly')).getPropertyValue('--open')) > .3);
    check(true,'Hovering lifts the parts of an object');
    for(const [object,section] of [['chip','experience'],['camera','work'],['book','fiction']]) {
      await page.evaluate(() => scrollTo({ top:0,behavior:'instant' })); await frames(page);
      await page.locator('.object-'+object).focus();
      check(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle !== 'none'),'Object shows keyboard focus: '+object);
      await page.keyboard.press('Enter');
      await page.waitForFunction(id => Math.abs(document.getElementById(id).getBoundingClientRect().top - document.querySelector('.site-header').clientHeight) < 4,section);
      check(new URL(page.url()).hash === '#'+section,'Object leads to its chapter: '+object);
    }
  });

  group('Chapters: light, pinned chip and navigation state',async ({ page }) => {
    await home(page);
    const seen = [];
    for(const [selector,scene,nav] of [['.hero','studio',null],['#experience','silicon','experience'],['#icm-buddy','night','work'],['#ridgefront','desert','work'],['#ai-rover','field','work'],['#train-a-tiny-ai','lesson','work'],['#crosswinds-in-sapa','dusk','work'],['#fiction','library','fiction'],['#about','studio','about']]) {
      await reveal(page,selector,120);
      await page.waitForFunction(scene => document.documentElement.dataset.scene === scene,scene);
      const current = await page.locator('.site-nav [aria-current]').evaluateAll(links => links.map(link => link.dataset.nav));
      seen.push({ selector,scene,current });
      check(current.join() === (nav || ''),'Navigation marks the visible chapter: '+selector,current);
    }
    const pin = async progress => {
      await page.evaluate(progress => { const section = document.querySelector('#experience'); const header = document.querySelector('.site-header').clientHeight; scrollTo({ top:section.getBoundingClientRect().top+scrollY-header+progress*(section.offsetHeight-innerHeight+header),behavior:'instant' }); },progress);
      await frames(page,3);
      return { top:await page.locator('.silicon-pin').evaluate(element => Math.round(element.getBoundingClientRect().top)),open:await openness(page,'.silicon-chip .assembly') };
    };
    const start = await pin(.02), end = await pin(.95);
    check(start.top === end.top && start.open < .1 && end.open === 1,'The chip section holds still while scrolling takes the chip apart',{ start,end });
    const visible = await page.evaluate(() => [document.querySelector('.handoff'),document.querySelector('.silicon-chip')].map(element => getComputedStyle(element).visibility));
    check(visible.join() === 'hidden,visible','Only one chip is visible after the hand-off',visible);
    await screenshot(page,'desktop-silicon');
  });

  group('Demo: long exposure',async ({ page }) => {
    await home(page);
    const demo = page.locator('[data-exposure]');
    await reveal(page,'[data-exposure]');
    for(const movement of ['zoom','focus','both']) {
      await page.waitForFunction(() => document.querySelector('[data-exposure]').dataset.state !== 'exposing');
      await page.click('[data-shutter="'+movement+'"]');
      await page.waitForFunction(() => document.querySelector('[data-exposure]').dataset.state === 'exposing');
      await page.waitForFunction(() => document.querySelector('[data-exposure]').dataset.state === 'done');
      const lit = await demo.locator('canvas').evaluate(canvas => { const data = canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data; let bright = 0; for(let i=0;i<data.length;i+=64) if(data[i]+data[i+1]+data[i+2] > 240) bright++; return bright/(data.length/64); });
      check(lit > .01 && lit < .7,'A '+movement+' exposure draws light without blowing out',lit);
      check(await page.locator('[data-shutter="'+movement+'"]').getAttribute('aria-pressed') === 'true' && (await page.locator('[data-exposure-status]').innerText()).length > 15,'The result is described: '+movement);
    }
    await screenshot(page,'desktop-exposure');
  });

  group('Demo: battle, every battlefield can be won',async () => {
    const { Game,UNITS } = await import('../public/showcase-assets/ridgefront/engine.js');
    const { battles,units } = await import('../src/scripts/ridgefront-battles.ts');
    check(units.every(unit => UNITS[unit.id]?.cost === unit.cost),'The cards show the game’s own prices');
    const train = (...types) => (game,second) => game.train('player',types[second % types.length]);
    const ways = { 'attack at once':[0],swordsmen:[12,train('blade')],archers:[12,train('archer')],'camel riders':[12,train('lancer')],'spearmen first':[35,train('shield','archer')],'two soldiers':[30,(game,second) => second < 2 && game.train('player','blade')],'never attack':[Infinity,train('blade','archer')] };
    const results = {};
    for(const battle of battles) for(const [way,[attack,orders]] of Object.entries(ways)) {
      const game = new Game({ mode:'drill',levelDef:battle.level,seed:11 });
      for(let second=0;second<180 && game.status === 'playing';second++) {
        if(second === attack) game.setStance('player','attack');
        orders?.(game,second);
        for(let i=0;i<10;i++) game.tick(.1);
        game.drainEvents();
        if(second % 20 === 0) await new Promise(setImmediate);
      }
      (results[battle.id] ??= {})[way] = game.status + ' ' + Math.round(game.time);
    }
    report.measurements.battles = results;
    for(const [id,played] of Object.entries(results)) {
      const { 'never attack':never,...rest } = played;
      check(Object.values(rest).every(result => result.startsWith('victory') && +result.split(' ')[1] > 45 && +result.split(' ')[1] < 170),'Attacking wins within three minutes, whoever was trained: '+id,rest);
      check(!never.startsWith('defeat'),'Holding back never loses the battle: '+id,never);
    }
  });

  group('Demo: battle',async ({ page,newPage }) => {
    // The packed engine, with a handle on the battle in progress so the end can be tested in seconds.
    const handle = target => target.route('**/ridgefront/engine.js',async route => {
      const body = await (await route.fetch()).text();
      const name = body.match(/([\w$]+) as Game\b/)[1];
      await route.fulfill({ contentType:'text/javascript',body:body.replace(name+' as Game','__Game as Game')+`\nclass __Game extends ${name}{constructor(options){super(options);window.battle=this}}` });
    });
    const state = target => target.locator('.ridgefront').getAttribute('data-state');
    const begin = async target => { await target.locator('[data-start]').click(); await target.waitForFunction(() => document.querySelector('.ridgefront').dataset.state === 'playing'); await target.waitForFunction(() => window.battle.time > .3); };
    const asked = [];
    page.on('request',request => /ridgefront\/(engine|assets)/.test(request.url()) && asked.push(request.url()));
    await handle(page);
    await home(page);
    await reveal(page,'.ridgefront');
    check(!asked.length,'Nothing of the game loads until it is asked for',asked);
    const poster = () => page.evaluate(() => [...document.querySelectorAll('.ridgefront-poster')].filter(image => getComputedStyle(image).opacity === '1').map(image => image.dataset.poster).join());
    await page.locator('[name=ridgefront-battle][value=embers]').check({ force:true });
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-poster=embers]')).opacity === '1');
    check(await poster() === 'embers','Choosing a battlefield shows it');
    await screenshot(page,'desktop-ridgefront');
    const height = await page.locator('.ridgefront').evaluate(element => element.offsetHeight);
    await begin(page);
    check(await page.evaluate(() => window.battle.map.id === 'cinder' && window.battle.faction === 'ember'),'The chosen battle begins');
    check(/break their walls/i.test(await page.locator('.ridgefront-call').innerText()),'The first words say what to do');
    check(await page.evaluate(() => { const box = document.querySelector('.ridgefront').getBoundingClientRect(); return box.top >= 0 && box.bottom <= innerHeight; }),'The field and its orders fit on a laptop screen together');
    const gold = () => page.locator('[data-gold]').innerText().then(Number);
    const before = await gold();
    await page.locator('[data-train=shield]').click();
    check(await gold() < before-150,'Training a soldier costs gold');
    check(await page.locator('[data-train=shield] [data-queue]').innerText().then(text => text.includes('1')),'The card says one is on the way');
    await page.evaluate(() => { window.battle.teams.player.gold = 10; });
    await page.locator('[data-train=lancer]').click();
    check(/not enough gold/i.test(await page.locator('.ridgefront-call').innerText()),'Too little gold is explained');
    await page.locator('[data-stance=attack]').click();
    check(await page.evaluate(() => window.battle.teams.player.stance) === 'attack' && await page.locator('[data-stance=attack]').getAttribute('aria-pressed') === 'true','Attack sends the army forward');
    await page.locator('[data-lead]').click();
    const soldier = () => page.evaluate(() => { const { controlled } = window.battle.teams.player; return controlled == null ? null : window.battle.unitMap.get(controlled)?.x ?? null; });
    const from = await soldier();
    const scrolled = await page.evaluate(() => scrollY);
    await page.keyboard.down('ArrowRight');
    await page.waitForFunction(x => { const { controlled } = window.battle.teams.player; return window.battle.unitMap.get(controlled)?.x > x+25; },from);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.down('Space');
    await page.waitForFunction(() => window.battle.teams.player.input.attack);
    await page.keyboard.up('Space');
    check(from !== null && await page.evaluate(() => scrollY) === scrolled,'One soldier can be moved and can strike from the keyboard, without scrolling the page');
    await page.keyboard.press('Escape');
    check(await soldier() === null && await page.locator('[data-page=orders]').evaluate(element => !element.inert),'Escape gives the army back');
    await page.locator('[data-lead]').click();
    await page.evaluate(() => { const { controlled } = window.battle.teams.player; window.battle.kill(window.battle.unitMap.get(controlled),null); });
    await page.waitForFunction(() => document.querySelector('.ridgefront').dataset.band === 'orders');
    check(/soldier fell/i.test(await page.locator('.ridgefront-call').innerText()),'Losing that soldier gives the army back and says so');
    const time = () => page.evaluate(() => window.battle.time);
    await page.locator('[data-pause]').click();
    const held = await time();
    await page.waitForTimeout(300);
    check(await time() === held && /carry on/i.test(await page.locator('[data-pause]').getAttribute('aria-label')),'Pause holds the battle');
    await page.locator('[data-pause]').click();
    await page.waitForFunction(held => window.battle.time > held,held);
    // Only a strip of the field on screen: above the fold with the pause button, or below it with the orders.
    const goOn = async () => { const from = await time(); return page.waitForFunction(from => window.battle.time > from+.2,from,{ timeout:10000 }).then(() => true,() => false); };
    await page.evaluate(() => scrollBy({ top:document.querySelector('.ridgefront').getBoundingClientRect().top-innerHeight+90,behavior:'instant' }));
    await page.waitForTimeout(250);
    await press(page,'[data-pause]');
    await press(page,'[data-pause]');
    check(await goOn(),'Carrying on brings the field back when it is below the screen');
    await reveal(page,'.ridgefront');
    await page.evaluate(() => { const field = document.querySelector('.ridgefront-field'); scrollBy({ top:field.getBoundingClientRect().bottom-document.querySelector('.site-header').clientHeight-20,behavior:'instant' }); });
    await page.waitForTimeout(250);
    await press(page,'[data-stance=defend]');
    check(await goOn(),'An order brings the field back when it is above the screen');
    await reveal(page,'#fiction');
    await page.waitForTimeout(250);
    const away = await time();
    await page.waitForTimeout(300);
    check(await time() === away,'The battle waits while it is off screen');
    await reveal(page,'.ridgefront');
    await page.evaluate(() => window.battle.destroyFortress(window.battle.teams.enemy.fortress));
    await page.waitForFunction(() => document.querySelector('.ridgefront').dataset.state === 'over',null,{ timeout:25000 });
    check(await page.locator('[data-result]').innerText() === 'Their walls are down' && /on the field/.test(await page.locator('[data-score]').innerText()),'Winning says so, with the score',await page.locator('[data-score]').innerText());
    check(await page.locator('.ridgefront [data-page=over] a').getAttribute('href') === 'https://seaboiii.github.io/ridgefront/','The end leads to the full game');
    check(await page.locator('.ridgefront').evaluate(element => element.offsetHeight) === height,'The panel keeps one height throughout');
    await page.locator('[data-again]').click();
    check(await state(page) === 'ready' && await page.locator('[data-start]').evaluate(element => element === document.activeElement),'Another battle can be chosen');
    await page.locator('[name=ridgefront-battle][value=snows]').check({ force:true });
    await begin(page);
    await page.evaluate(() => window.battle.destroyFortress(window.battle.teams.player.fortress));
    await page.waitForFunction(() => document.querySelector('.ridgefront').dataset.state === 'over',null,{ timeout:25000 });
    check(await page.locator('[data-result]').innerText() === 'Your walls have fallen','Losing says so too');
    await page.context().close();

    const phone = await newPage({ viewport:{ width:390,height:844 },hasTouch:true,isMobile:true,reducedMotion:'reduce' });
    await handle(phone.page);
    await home(phone.page);
    await reveal(phone.page,'.ridgefront',70);
    await phone.page.locator('[data-start]').tap();
    await phone.page.waitForFunction(() => window.battle?.time > .3);
    check(await phone.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.ridgefront-cards button')].every(card => card.scrollWidth <= card.clientWidth+1)),'Cards and field fit a phone');
    check(await phone.page.evaluate(() => [...document.querySelectorAll('.ridgefront-page:not([inert]) button')].every(button => button.offsetHeight >= 44)),'Every order is big enough to tap');
    await screenshot(phone.page,'phone-ridgefront');
    await phone.context.close();
    for(const [width,height] of [[320,640],[844,390]]) {
      const small = await newPage({ viewport:{ width,height },hasTouch:true,isMobile:true,reducedMotion:'reduce' });
      await handle(small.page);
      await home(small.page);
      await reveal(small.page,'.ridgefront',70);
      await small.page.locator('[data-start]').tap();
      await small.page.waitForFunction(() => window.battle?.time > .3);
      const seen = await small.page.evaluate(() => { const header = document.querySelector('.site-header').getBoundingClientRect().bottom; const field = document.querySelector('.ridgefront-field').getBoundingClientRect(), attack = document.querySelector('[data-stance=attack]').getBoundingClientRect(); return { above:Math.round(field.top-header),below:Math.round(innerHeight-attack.bottom) }; });
      check(await small.page.evaluate(() => [...document.querySelectorAll('.ridgefront-stage canvas')].filter(canvas => !canvas.hidden).every(canvas => Math.abs(canvas.width/canvas.height-canvas.clientWidth/canvas.clientHeight) < .02)),`Soldiers are not squashed at ${width}×${height}`);
      check(seen.above >= -1 && seen.below >= 0,`The field and Attack are on screen together at ${width}×${height}`,seen);
      await small.context.close();
    }

    // A phone turned on its side while the battle is paused, with and without WebGL to light the scene.
    for(const lit of [true,false]) {
      const turned = await newPage({ viewport:{ width:390,height:844 },hasTouch:true,isMobile:true },lit ? undefined : () => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type,...rest) { return type.startsWith('webgl') ? null : original.call(this,type,...rest); };
      });
      await handle(turned.page);
      await home(turned.page);
      await reveal(turned.page,'.ridgefront',70);
      await turned.page.locator('[data-start]').tap();
      await turned.page.waitForFunction(() => window.battle?.time > .3);
      await turned.page.locator('[data-pause]').tap();
      // Every layer on show has to fit the field, and the ink underneath has to hold a drawing.
      const picture = () => turned.page.evaluate(() => {
        const layers = [...document.querySelectorAll('.ridgefront-stage canvas')].filter(canvas => !canvas.hidden);
        const { data } = layers[0].getContext('2d').getImageData(0,0,layers[0].width,layers[0].height);
        let painted = 0;
        for(let index=3;index<data.length;index+=4) if(data[index]) painted++;
        return { painted:painted/(data.length/4),fits:layers.every(canvas => Math.abs(canvas.width/canvas.height-canvas.clientWidth/canvas.clientHeight) < .02),layers:layers.length };
      });
      const upright = await picture(), stopped = await turned.page.evaluate(() => window.battle.time);
      await turned.page.setViewportSize({ width:844,height:390 });
      await turned.page.waitForTimeout(400);
      const sideways = await picture();
      check(sideways.fits && sideways.painted > upright.painted/2 && upright.painted > .02,'A paused battle is drawn again when the phone turns, '+(lit ? 'with' : 'without')+' WebGL',{ upright,sideways });
      check(await turned.page.evaluate(() => window.battle.time) === stopped,'Drawing it again does not move the battle on, '+(lit ? 'with' : 'without')+' WebGL');
      await turned.context.close();
    }

    // The battlefield is settled once its art starts loading.
    const slow = await newPage();
    await handle(slow.page);
    const art = [];
    await slow.page.route('**/ridgefront/assets/art/**',async route => { art.push(route.request().url().split('/art/')[1]); await new Promise(done => setTimeout(done,700)); await route.continue(); });
    await home(slow.page);
    await reveal(slow.page,'.ridgefront');
    await slow.page.locator('[data-start]').click();
    for(let i=0;i<50 && !art.length;i++) await slow.page.waitForTimeout(50);
    await slow.page.evaluate(() => document.querySelector('[name=ridgefront-battle][value=snows]').click());
    await slow.page.waitForFunction(() => window.battle?.time > .1);
    const fought = await slow.page.evaluate(() => window.battle.map.art);
    check(art.some(name => fought.endsWith(name)),'The battle that starts is the one whose art was loaded',{ fought,art });
    check(await slow.page.evaluate(() => document.querySelector('[name=ridgefront-battle]:checked').value === document.querySelector('.ridgefront').dataset.battle && !document.querySelector('.ridgefront-maps').disabled),'The choice of battlefield matches, and opens again afterwards');
    await slow.context.close();

    const broken = await newPage();
    await broken.page.route('**/ridgefront/engine.js',route => route.abort());
    await home(broken.page);
    await reveal(broken.page,'.ridgefront');
    await broken.page.locator('[data-start]').click();
    await broken.page.waitForFunction(() => /couldn.t load/.test(document.querySelector('.ridgefront-call').textContent));
    check(await state(broken.page) === 'ready' && await broken.page.locator('[data-start]').innerText() === 'Try again','If the game can’t load, it says so and offers another try');
  });

  group('Demo: rover',async ({ page }) => {
    await home(page);
    await reveal(page,'[data-rover]');
    const status = page.locator('[data-rover-status]');
    await page.click('[data-rover-step]');
    check(/^Step 1: /.test(await status.innerText()) && await page.locator('.rover-rules .is-active').count() === 1,'One step names the rule that fired',await status.innerText());
    await page.click('[data-rover-clear]');
    check(await page.locator('.rover-cell[aria-pressed="true"]').count() === 0,'Clear removes every crate');
    await page.locator('.rover-cell[data-cell="3,2"]').click();
    check(await page.locator('.rover-cell[data-cell="3,2"]').getAttribute('aria-pressed') === 'true','A pointer places a crate');
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('Space');
    check(await page.locator('.rover-cell[data-cell="4,2"]').getAttribute('aria-pressed') === 'true','The keyboard moves around the map and places a crate');
    await page.click('[data-rover-run]');
    await page.waitForFunction(() => document.querySelector('[data-rover]').dataset.outcome);
    check(await page.locator('[data-rover]').getAttribute('data-outcome') === 'flag','The rover reaches the flag',await status.innerText());
  });

  group('Demo: shapes',async ({ page }) => {
    await home(page);
    await reveal(page,'[data-sketch]');
    const guess = page.locator('[data-guess]');
    const pad = await page.locator('[data-pad]').boundingBox();
    const at = (x,y) => page.mouse.move(pad.x+pad.width*x,pad.y+pad.height*y,{ steps:10 });
    await at(.5,.2); await page.mouse.down(); await at(.8,.75); await at(.2,.75); await at(.5,.2); await page.mouse.up();
    await page.waitForFunction(() => document.querySelector('[data-guess]').textContent === 'Triangle');
    check(true,'A hand-drawn triangle is recognised');
    const taught = () => page.locator('[data-class="Star"] canvas').count();
    const draw = async shape => { const before = await page.locator('[data-guess]').innerText(); await page.click('[data-draw="'+shape+'"]'); await page.waitForTimeout(1500); return { before,after:await guess.innerText() }; };
    const wrong = await draw('Star');
    check(wrong.after !== 'Star' && await taught() === 0,'It cannot name a star before it has seen one',wrong);
    await page.click('[data-teach="Star"]');
    check(await taught() === 1,'Teaching adds the drawing to the examples');
    check((await draw('Star')).after === 'Star','After one example it recognises a new star');
    check((await draw('Circle')).after === 'Circle','It still knows a circle');
    const clipped = await page.locator('.sketch-examples').evaluateAll(rows => rows.filter(row => row.scrollWidth > row.clientWidth+1 && row.children.length <= 3).length);
    check(clipped === 0,'Example thumbnails fit their rows');
  });

  group('Demo: visual novel',async ({ page }) => {
    await home(page);
    await reveal(page,'.crosswinds-band');
    const stage = page.locator('[data-crosswinds]');
    const press = name => stage.getByRole('button',{ name }).click();
    const height = async () => Math.round((await stage.boundingBox()).height);
    const face = () => page.locator('.crosswinds-face').evaluate(element => { const style = getComputedStyle(element); return style.opacity+' '+style.backgroundPosition; });
    const before = await height();
    // Each name has to stand under the woman it belongs to: five equal columns, as in the picture.
    const names = await page.locator('.crosswinds-names li').evaluateAll(items => items.map(item => { const box = item.getBoundingClientRect(); const picture = document.querySelector('.crosswinds-picture').getBoundingClientRect(); return { name:item.querySelector('strong').textContent,x:Math.round((box.left+box.width/2-picture.left)/picture.width*100) }; }));
    check(JSON.stringify(names.map(({ x }) => x)) === '[10,30,50,70,90]','Five women are introduced, each above her name',names);
    const faces = []; const feelings = [];
    for(const answer of [/spare of everything/,/My email/,/You first/]) {
      await press('Play the opening'); await press('Next');
      check(await stage.locator('.crosswinds-choices button:visible').count() === 3,'Dasha asks a question with three answers');
      await press(answer);
      faces.push(await face()); feelings.push(await page.locator('.crosswinds-felt').innerText());
      check(await stage.locator('.crosswinds-beat:not([inert])').count() === 1 && await height() === before,'The page keeps its height while the story moves on');
      await press('Next');
      await page.waitForFunction(() => /^0(px|%)/.test(getComputedStyle(document.querySelector('.crosswinds-valley')).maskPosition));
      const link = stage.getByRole('link',{ name:'Play the whole story' });
      check((await link.getAttribute('href')).endsWith('/visual_novel/') && await page.evaluate(() => document.activeElement.textContent) === 'Play the whole story','The fog lifts, and the story leads to the game');
      await press('Start again');
    }
    check(new Set(faces).size === 3 && faces.every(value => value.startsWith('1')),'Her face changes with each answer',faces);
    check(feelings[0] === 'Dasha trusts you more' && feelings.every(Boolean),'The answer changes how she feels about you',feelings);
    check(await stage.locator('img').evaluateAll(images => images.every(image => image.complete && image.naturalWidth > 0)),'Every painting has loaded');
  });

  group('Demo: visual novel on a laptop screen',async ({ newPage }) => {
    for(const [width,height] of [[1280,800],[1366,768]]) {
      const { page,context } = await newPage({ viewport:{ width,height } });
      await home(page);
      await reveal(page,'.crosswinds',70);
      const box = await page.locator('.crosswinds').boundingBox();
      check(box.y >= 0 && box.y+box.height <= height,`Picture and words fit the screen together at ${width}×${height}`,box);
      await context.close();
    }
  });

  group('Demo: first lines',async ({ page }) => {
    await home(page);
    await reveal(page,'.first-lines');
    const titles = [];
    for(let index=0;index<3;index++) {
      await page.locator('.first-cover input').nth(index).check({ force:true });
      await page.waitForFunction(index => getComputedStyle(document.querySelectorAll('.first-page')[index]).opacity === '1',index);
      const open = page.locator('.first-page').nth(index);
      titles.push(await open.locator('cite').innerText());
      check(await page.locator('.first-page:visible').count() >= 1 && (await open.locator('blockquote').innerText()).length > 20,'A cover opens its first line: '+titles[index]);
    }
    check(new Set(titles).size === 3,'Three different novels are offered',titles);
    if(!portfolioOnly) {
      const link = page.locator('.first-page').nth(2).locator('a');
      const opening = await page.locator('.first-page').nth(2).locator('blockquote').innerText();
      await link.click(); await page.waitForLoadState('load');
      const words = text => text.replace(/[^\p{L}\p{N}]+/gu,' ').trim();
      check(words(await page.locator('.prose-reader').innerText()).includes(words(opening).slice(0,60)),'Keep reading opens the chapter that contains the line');
    }
  });

  group('Portfolio and library lead to each other',async ({ page,newPage }) => {
    if(portfolioOnly) return;
    await home(page);
    await page.locator('.site-header').getByRole('link',{ name:'Novel library' }).click();
    await page.waitForURL('**/novel/');
    for(const selector of ['.header-portfolio','.library-about a[href="/"]','.site-footer a[href="/"]']) {
      await page.goto(base+'/novel/',{ waitUntil:'load' });
      await page.locator(selector).click();
      await page.waitForSelector('html[data-ready="true"] .hero',{ state:'attached' });
      check((await page.locator('h1').innerText()).trim() === 'Aleem Siddique','The library link opens the real portfolio: '+selector);
    }
    for(const width of [320,390]) {
      const phone = await newPage({ viewport:{ width,height:800 },isMobile:true,hasTouch:true });
      await phone.page.goto(base+'/novel/',{ waitUntil:'load' });
      const box = await phone.page.locator('.header-portfolio').boundingBox();
      const tools = await phone.page.locator('.site-header-tools').boundingBox();
      check(box.width >= 40 && box.height >= 40 && tools.x+tools.width <= width && await overflow(phone.page) <= 0,'The way back fits the library header at '+width+'px',{ box,tools });
    }
  });

  group('Case studies',async ({ page,context }) => {
    for(const slug of cases) {
      const response = await page.goto(base+'/work/'+slug+'/',{ waitUntil:'load' });
      check(response.status() === 200 && await page.locator('h1').count() === 1 && await page.locator('.case-notes section').count() >= 3,'Case study tells the full story: '+slug);
      check(await page.locator('.case-facts dd').count() === 4 && await page.locator('.case-facts a').count() >= 1,'Role, context, year, tools and links are listed: '+slug);
      const media = await page.locator('main img').evaluateAll(images => images.map(image => image.getAttribute('src')));
      const broken = [];
      for(const path of new Set(media)) if((await context.request.get(base+path)).status() !== 200) broken.push(path);
      check(!broken.length,'Case study images resolve: '+slug,broken);
      const next = await page.locator('.case-next a').getAttribute('href');
      check(next === '/work/'+cases[(cases.indexOf(slug)+1)%cases.length]+'/','Case study leads to the next one: '+slug,next);
    }
    await page.goto(base+'/work/icm-buddy/',{ waitUntil:'load' }); await screenshot(page,'desktop-case');
  });

  group('Old addresses still lead somewhere',async ({ page,newPage }) => {
    for(const slug of retired) {
      await page.goto(base+'/work/'+slug+'/',{ waitUntil:'load' });
      await page.waitForURL(base+'/#work');
    }
    check(true,'Retired project pages lead to the selection');
    for(const [hash,expected] of [['#project/icm-buddy','/work/icm-buddy/'],['#project/novels-library','/work/novels-library/'],['#project/tetris','/#work'],['#stage-ai-rover','/#ai-rover'],['#stage-classility','/#work'],['#project-index','/#work'],['#experiments','/#work'],['#writing','/#fiction']]) {
      const old = await newPage();
      await old.page.goto(base+'/'+hash,{ waitUntil:'load' });
      const reached = await old.page.waitForURL(base+expected,{ timeout:5000 }).then(() => true,() => false);
      check(reached,'Old link '+hash+' reaches '+expected,old.page.url());
      await old.context.close();
    }
  });

  group('Motion preference',async ({ page,newPage }) => {
    await home(page);
    await reveal(page,'#ai-rover');
    const top = () => page.locator('#ai-rover').evaluate(element => element.getBoundingClientRect().top);
    const before = await top();
    await press(page,'[data-motion-toggle]'); await frames(page,3);
    const paused = await top();
    check(await page.locator('html').getAttribute('data-motion') === 'off' && Math.abs(paused-before) < 3,'Pausing motion keeps the reading position',{ before,paused });
    check(await page.locator('.silicon-pin').evaluate(element => getComputedStyle(element).position) !== 'sticky','Pausing motion releases the pinned section');
    await press(page,'[data-motion-toggle]'); await frames(page,3);
    const resumed = await top();
    check(Math.abs(resumed-before) < 3,'Resuming motion keeps the reading position',{ before,resumed });
    await page.evaluate(() => scrollTo({ top:document.querySelector('#experience').getBoundingClientRect().top+scrollY+400,behavior:'instant' })); await frames(page,3);
    const heading = () => page.locator('.silicon-heading').evaluate(element => element.getBoundingClientRect().top);
    const pinned = await heading();
    await press(page,'[data-motion-toggle]'); await frames(page,3);
    const released = await heading();
    check(Math.abs(released-pinned) < 30,'The chip section stays in view when it is released',{ pinned,released });
    await page.reload({ waitUntil:'load' });
    check(await page.locator('html').getAttribute('data-motion') === 'off' && await page.locator('[data-motion-toggle]').getAttribute('aria-label') === 'Resume motion','The choice survives a reload');
    await page.locator('#ai-rover').getByRole('link',{ name:/case study/i }).click();
    await page.waitForURL('**/work/ai-rover/');
    check(await page.locator('html').getAttribute('data-motion') === 'off','The choice carries over to the next page');
    await press(page,'[data-motion-toggle]');
    check(await page.locator('html').getAttribute('data-motion') === 'on','Motion can be resumed');
    // Pausing also ends whatever a demo is in the middle of, with its result in place.
    const running = await newPage();
    await home(running.page);
    // Counted in drawn frames, because a busy machine stretches seconds but not frames.
    for(const [name,area,start,settled] of [
      ['exposure','[data-exposure]','[data-shutter="zoom"]',() => document.querySelector('[data-exposure]').dataset.state === 'done' && document.querySelector('[data-shutter="zoom"]').getAttribute('aria-pressed') === 'true'],
      ['rover','[data-rover]','[data-rover-run]',() => document.querySelector('[data-rover]').dataset.outcome === 'flag' && document.querySelector('[data-rover-run]').textContent === 'Run mission'],
      ['shape','[data-sketch]','[data-draw="Square"]',() => document.querySelector('[data-guess]').textContent === 'Square'],
    ]) {
      await reveal(running.page,area);
      await running.page.click(start);
      await running.page.waitForTimeout(80);
      await running.page.evaluate(settled => {
        const done = new Function('return ('+settled+')()');
        window.framesToSettle = new Promise(resolve => document.querySelector('[data-motion-toggle]').addEventListener('click',() => {
          let count = 0;
          const look = () => { if(done() || count > 60) resolve(count); else { count++; requestAnimationFrame(look); } };
          requestAnimationFrame(look);
        },{ once:true }));
      },settled.toString());
      await press(running.page,'[data-motion-toggle]');
      const settling = await running.page.evaluate(() => window.framesToSettle);
      check(settling <= 6,'Pausing motion finishes a running '+name+' at once',settling);
      await press(running.page,'[data-motion-toggle]');
    }
    const reduced = await newPage({ reducedMotion:'reduce' });
    await home(reduced.page);
    check(await reduced.page.locator('html').getAttribute('data-motion') === 'off' && await openness(reduced.page,'.silicon-chip .assembly') === 1,'Reduced motion shows the chip already open');
    await reveal(reduced.page,'[data-exposure]');
    const animations = await reduced.page.evaluate(() => document.getAnimations().filter(animation => animation.playState === 'running').length);
    check(animations === 0,'Nothing animates by itself with reduced motion',animations);
    await reduced.page.click('[data-shutter="zoom"]');
    await reduced.page.waitForFunction(() => document.querySelector('[data-exposure]').dataset.state === 'done');
    check(true,'Demos still give a result with reduced motion');
  });

  group('Without JavaScript',async ({ newPage }) => {
    const { page } = await newPage({ javaScriptEnabled:false });
    await page.goto(base+'/',{ waitUntil:'load' });
    check(await page.locator('h1').isVisible() && await page.locator('#work article').count() === projects.length && await page.locator('.first-page blockquote').first().isVisible(),'Introduction, projects and fiction are all present');
    check(await page.locator('[data-shutter]').first().isHidden() && await page.locator('[data-rover-run]').isHidden() && await page.locator('[data-motion-toggle]').isHidden(),'Controls that need JavaScript are not shown');
    await page.locator('#icm-buddy').getByRole('link',{ name:/case study/i }).click();
    check(new URL(page.url()).pathname === '/work/icm-buddy/' && await page.locator('.case-notes section').count() >= 3,'Case studies open as ordinary pages');
  });

  group('Responsive layout',async ({ newPage }) => {
    for(const [width,height] of [[320,640],[390,844],[768,1024],[1024,768],[1366,768],[1920,1080]]) {
      const { page,context } = await newPage({ viewport:{ width,height },isMobile:width < 800,hasTouch:width < 800 });
      for(const path of ['/',...cases.map(slug => '/work/'+slug+'/')]) {
        await page.goto(base+path,{ waitUntil:'load' }); await page.evaluate(() => document.fonts.ready);
        const cut = await page.evaluate(() => [...document.querySelectorAll('h1,h2,h3,p,a,button,label,li')].filter(element => { const box = element.getBoundingClientRect(); return box.width && getComputedStyle(element).visibility !== 'hidden' && !element.closest('.cover-wall,.skip-link') && (box.right > document.documentElement.clientWidth+1 || box.left < -1); }).map(element => element.tagName+'.'+element.className).slice(0,5));
        check(await overflow(page) <= 0 && !cut.length,'Everything fits at '+width+' × '+height+': '+path,cut);
        if(path === '/') {
          await page.waitForTimeout(1500);
          if(width >= 1024) check(await page.locator('.object-label').evaluateAll(labels => labels.every(label => label.getBoundingClientRect().bottom <= innerHeight)),'The whole still life fits the first screen at '+width+' × '+height);
          if(width <= 390) {
            const small = await page.locator('main a.button,main button.button,.site-header a,.site-header button').evaluateAll(items => items.filter(item => { const box = item.getBoundingClientRect(); return box.height && box.height < 40; }).map(item => item.textContent.trim()));
            check(!small.length,'Touch targets are large enough at '+width+'px',small);
            await screenshot(page,'mobile-'+width+'-hero');
          }
        }
      }
      await context.close();
    }
  });

  group('Constrained loading',async ({ newPage }) => {
    const { page } = await newPage({ viewport:{ width:390,height:844 },isMobile:true,hasTouch:true });
    const requests = [];
    page.on('request',request => requests.push(request.url()));
    await home(page);
    const sheets = requests.filter(url => url.includes('/assemblies/'));
    check(sheets.length >= 3 && sheets.every(url => url.endsWith('-960.avif')),'Phones receive the small object artwork',sheets);
    check(!requests.some(url => /\.(mp4|webm|glb)(\?|$)/.test(url)),'No movies or model files are requested');
    const shift = await page.evaluate(() => new Promise(resolve => { let total = 0; new PerformanceObserver(list => list.getEntries().forEach(entry => { if(!entry.hadRecentInput) total += entry.value; })).observe({ type:'layout-shift',buffered:true }); setTimeout(() => resolve(total),300); }));
    report.measurements.mobileLayoutShift = shift;
    check(shift < .1,'The page does not jump while loading',shift);
  });

  group('Quiet page: nothing runs or loads until it is wanted',async ({ page,context }) => {
    await context.addInitScript(() => { window.drawn = 0; const next = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = action => next(time => { window.drawn++; action(time); }); });
    const files = [];
    page.on('response',async response => { const file = { url:response.url(),size:0 }; files.push(file); file.size = (await response.body().catch(() => '')).length; });
    const wanted = pattern => files.filter(file => pattern.test(file.url)).map(file => file.url.split('/').at(-1));
    /** Frames asked for and endless movements during half a second. frames() itself asks for none here. */
    const busy = () => page.evaluate(async () => {
      const before = window.drawn;
      await new Promise(done => { setTimeout(done,500); });
      return { frames:window.drawn-before,moving:document.getAnimations().filter(animation => animation.playState === 'running' && animation.effect.getTiming().iterations === Infinity).map(animation => animation.animationName) };
    });
    const idle = state => state.frames === 0 && !state.moving.length;
    await home(page);
    await page.waitForTimeout(400);
    const first = Math.round(files.reduce((total,file) => total+file.size,0)/1024);
    report.measurements.firstScreenKB = first;
    check(first < 1000,'The first screen stays under 1,000 KB',first);
    for(const section of ['.hero','#experience','#icm-buddy','#ridgefront','#ai-rover','#train-a-tiny-ai','#crosswinds-in-sapa','#fiction','#about']) {
      await reveal(page,section);
      if(section === '#icm-buddy') { await reveal(page,'[data-exposure]'); await page.waitForFunction(() => document.querySelector('[data-exposure]').dataset.state === 'done',null,{ timeout:30000 }); }
      await page.waitForTimeout(300);
      const state = await busy();
      check(idle(state),'Nothing keeps running while resting on '+section,state);
    }
    const all = Math.round(files.reduce((total,file) => total+file.size,0)/1024);
    report.measurements.wholePageKB = all;
    check(all < 2900,'Scrolling through the whole page stays under 2,900 KB',all);
    check(!wanted(/ridgefront\/(engine|assets|embers\.|snows\.)|crosswinds\/(pass|valley|dasha)/).length,'Battles and story scenes are not fetched by scrolling past',wanted(/ridgefront|crosswinds/));

    await reveal(page,'.crosswinds');
    await page.click('[data-to=pass]');
    await page.waitForFunction(() => document.querySelector('.crosswinds').dataset.beat === 'pass');
    check((await busy()).moving.length > 0 && await page.evaluate(() => [...document.querySelectorAll('.crosswinds-scene > picture:first-child img, .crosswinds-dasha img')].every(image => image.naturalWidth > 0)),'The story scene appears with its paintings, and breathes');
    await reveal(page,'.ridgefront');
    await page.waitForTimeout(300);
    const left = await busy();
    check(idle(left),'The story scene stops while it is off screen',left);
    await page.click('[data-start]');
    await page.waitForFunction(() => document.querySelector('.ridgefront').dataset.state === 'playing');
    check((await busy()).frames > 0,'A started battle runs');
    await page.click('[data-pause]');
    const paused = await busy();
    check(idle(paused),'A paused battle does no work',paused);
    await page.click('[data-pause]');
    await reveal(page,'#ai-rover');
    await page.waitForTimeout(300);
    const away = await busy();
    check(idle(away),'A battle left behind does no work',away);
  });

  group('Accessibility: homepage',async ({ page }) => {
    await home(page);
    await page.keyboard.press('Tab');
    check(await page.evaluate(() => document.activeElement.classList.contains('skip-link')),'The skip link comes first');
    await page.click('[data-motion-toggle]');
    await axe(page,'Homepage');
  });
  group('Accessibility: phone and case studies',async ({ newPage }) => {
    const phone = await newPage({ viewport:{ width:390,height:844 },isMobile:true,hasTouch:true,reducedMotion:'reduce' });
    await home(phone.page); await axe(phone.page,'Homepage on a phone');
    const { page } = await newPage({ reducedMotion:'reduce' });
    for(const slug of cases) { await page.goto(base+'/work/'+slug+'/',{ waitUntil:'load' }); await axe(page,'Case study '+slug); }
  });

  if(portfolioOnly) report.skipped.push('Reader and legacy standalone routes: QA_SCOPE=portfolio');
  else group('Preserved reader search, theme, settings and legacy routes',async ({page,context}) => {
    const response = await page.goto(base+'/novel/',{waitUntil:'networkidle'});
    check(response.status() === 200,'Novel library is present in the assembled preview');
    const novelDirectories = (await readdir(resolve(dirname(fileURLToPath(import.meta.url)), '../../novel'), { withFileTypes: true })).filter(entry => entry.isDirectory()).length;
    check(await page.locator('.catalogue-grid .book-card:not(.book-card-visual)').count() === novelDirectories,'Complete catalogue lists every novel',{expected:novelDirectories});
    const search = page.getByRole('searchbox',{name:/^Search novels by/});
    await search.fill('Second Skin');
    await page.waitForFunction(() => document.querySelectorAll('.catalogue-grid .book-card').length === 2);
    check(await page.locator('.catalogue-grid .book-card h3').evaluateAll(titles => titles.length === 2 && titles.every(title => title.textContent.includes('Second Skin'))),'Novel search finds both Second Skin books');
    await search.fill('No such novel 6e12e0');
    await page.waitForFunction(() => document.querySelectorAll('.catalogue-grid .book-card').length === 0);
    check(await page.locator('.catalogue-grid .book-card').count() === 0 && await page.locator('.catalogue-empty').isVisible(),'Novel search excludes nonmatching catalogue titles');
    await search.fill('');
    const theme = await page.locator('html').getAttribute('data-theme');
    await page.getByRole('button',{name:/Switch to .* mode/}).click();
    const changed = await page.locator('html').getAttribute('data-theme');
    check(changed !== theme,'Library theme toggles');
    await page.reload({waitUntil:'networkidle'});
    check(await page.locator('html').getAttribute('data-theme') === changed,'Library theme persists after refresh');
    await page.goto(base+'/novel/second-skin/Chapter1/',{waitUntil:'networkidle'});
    check(await page.locator('.prose-reader').count() === 1,'A real novel chapter renders');
    check(await page.locator('html').getAttribute('data-reader-theme') === (changed === 'light' ? 'paper' : 'night'),'Reader initializes an appropriate page theme from the library preference');
    await page.getByRole('button',{name:'Reading appearance',exact:true}).click();
    const appearance = page.getByRole('dialog',{name:'Make yourself comfortable'});
    check(await appearance.isVisible(),'Reader appearance controls remain available');
    await appearance.getByRole('combobox',{name:'Typeface'}).selectOption('source');
    await appearance.locator('[data-theme-choice="sepia"]').click();
    await appearance.getByRole('button',{name:'Close Make yourself comfortable'}).click();
    await page.reload({waitUntil:'domcontentloaded'});
    check(await page.evaluate(() => JSON.parse(localStorage.getItem('reader-prefs') || '{}').fontId === 'source' && document.documentElement.style.getPropertyValue('--reader-font').includes('Source Serif')),'Reader font preference persists and applies after refresh');
    check(await page.locator('html').getAttribute('data-reader-theme') === 'sepia','Independent reader page theme persists after refresh');
    check(await page.locator('html').getAttribute('data-theme') === changed,'Library theme remains available alongside reader page preferences');
    await page.evaluate(() => scrollTo({top:0,behavior:'instant'}));
    await page.locator('.reader-contents-button').waitFor({state:'visible'});
    await page.locator('.reader-contents-button').click();
    const contents = page.getByRole('dialog',{name:'Chapter contents',exact:true});
    check(await contents.isVisible() && await contents.locator('.reader-contents-list a[aria-current="page"]').count() === 1,'Chapter contents identifies the current chapter');
    await contents.getByRole('button',{name:'Close Chapter contents'}).click();
    for(const path of ['/novel/second-skin/Chapter15/','/novel/as-if-you-never-left/EpilogueA/','/novel/as-if-you-never-left/EpilogueB/','/foryou.html','/hny.html','/vday.html']) {
      const response = await context.request.get(base+path);
      check(response.status() === 200,'Preserved chapter, epilogue or standalone page resolves: '+path);
    }
  });

  await Promise.all(Array.from({ length:workers },async () => { while(queue.length) await queue.shift()(); }));
  check(!report.pageErrors.length,'No portfolio or reader JavaScript errors',report.pageErrors);
} catch(error) { check(false,'QA setup or ungrouped failure: '+error.message); }
finally {
  await browser.close();
  const summary = { url:base,scope:report.scope,passed:report.checks.filter(item => item.pass).length,failed:report.checks.filter(item => !item.pass).length,groups:report.groups.length,skipped:report.skipped,failures:report.failures,accessibility:report.accessibility,measurements:report.measurements,screenshots:report.screenshots };
  const suffix = groupFilter.length ? '-targeted':'';
  await writeFile(resolve(output,'report'+suffix+'.json'),JSON.stringify(report,null,2)+'\n');
  await writeFile(resolve(output,'summary'+suffix+'.json'),JSON.stringify(summary,null,2)+'\n');
  console.log(JSON.stringify(summary,null,2));
  if(report.failures.length) process.exitCode=1;
}
