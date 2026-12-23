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
const projects = ['icm-buddy','ai-rover','train-a-tiny-ai','crosswinds-in-sapa'];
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
    check(listed.join() === projects.join(),'Exactly the four selected projects are shown, in order',listed);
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
    for(const [selector,scene,nav] of [['.hero','studio',null],['#experience','silicon','experience'],['#icm-buddy','night','work'],['#ai-rover','field','work'],['#train-a-tiny-ai','lesson','work'],['#crosswinds-in-sapa','dusk','work'],['#fiction','library','fiction'],['#about','studio','about']]) {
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

  group('Demo: story choice and first lines',async ({ page }) => {
    await home(page);
    await reveal(page,'.crosswinds-demo');
    await page.locator('.crosswinds-choice summary').click();
    check(await page.getByRole('link',{ name:'Continue in the game' }).isVisible(),'Choosing continues the story and leads to the game');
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
    for(const [name,area,start,limit,settled] of [
      ['exposure','[data-exposure]','[data-shutter="zoom"]',1500,() => document.querySelector('[data-exposure]').dataset.state === 'done' && document.querySelector('[data-shutter="zoom"]').getAttribute('aria-pressed') === 'true'],
      ['rover','[data-rover]','[data-rover-run]',150,() => document.querySelector('[data-rover]').dataset.outcome === 'flag' && document.querySelector('[data-rover-run]').textContent === 'Run mission'],
      ['shape','[data-sketch]','[data-draw="Square"]',150,() => document.querySelector('[data-guess]').textContent === 'Square'],
    ]) {
      await reveal(running.page,area);
      await running.page.click(start);
      await running.page.waitForTimeout(80);
      await press(running.page,'[data-motion-toggle]');
      const stopped = await running.page.waitForFunction(settled,null,{ timeout:limit }).then(() => true,() => false);
      check(stopped,'Pausing motion finishes a running '+name+' at once');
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
    check(await page.locator('h1').isVisible() && await page.locator('#work article').count() === 4 && await page.locator('.first-page blockquote').first().isVisible(),'Introduction, projects and fiction are all present');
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
    check(sheets.length >= 3 && sheets.every(url => url.endsWith('-small.webp')),'Phones receive the small object artwork',sheets);
    check(!requests.some(url => /\.(mp4|webm|glb)(\?|$)/.test(url)),'No movies or model files are requested');
    const shift = await page.evaluate(() => new Promise(resolve => { let total = 0; new PerformanceObserver(list => list.getEntries().forEach(entry => { if(!entry.hadRecentInput) total += entry.value; })).observe({ type:'layout-shift',buffered:true }); setTimeout(() => resolve(total),300); }));
    report.measurements.mobileLayoutShift = shift;
    check(shift < .1,'The page does not jump while loading',shift);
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
    check(await page.locator('.catalogue-grid .book-card').count() === novelDirectories,'Complete catalogue lists every novel',{expected:novelDirectories});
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
