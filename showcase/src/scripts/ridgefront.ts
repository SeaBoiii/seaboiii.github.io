import { battles, units, type Battle } from './ridgefront-battles';
import { motionEnabled, onPause } from './motion';

const home = '/showcase-assets/ridgefront/';
const champions = new Set(['elephant', 'warlord']);

/* The parts of the game's engine this page touches (public/showcase-assets/ridgefront/engine.js). */
interface Soldier { id: number; type: string; team: 'player' | 'enemy'; x: number; dead: boolean; ally?: boolean; atk: unknown; sheltered?: boolean; def: { combat?: boolean; hero?: boolean } }
interface Side { gold: number; controlled: number | null; fortress: { x: number; hp: number; maxHp: number }; queues: Record<string, { count: number }>; stats: { lost: number; kills: number } }
interface GameEvent { type: string; team?: string; msg?: string; utype?: string }
interface Game {
  time: number; width: number; status: 'playing' | 'victory' | 'defeat'; units: Soldier[];
  teams: { player: Side; enemy: Side };
  tick(seconds: number): void; drainEvents(): GameEvent[]; train(team: string, type: string): { ok: boolean };
  setStance(team: string, stance: string): void; control(team: string, id: number | null): boolean; setInput(team: string, input: object): void;
}
interface Renderer {
  cam: { x: number; target: number }; view: { w: number }; settings: Record<string, unknown>;
  ensure(map: string, faction: string): Promise<unknown>; setGame(game: Game): void; resize(): void; setQuality(step: object): void;
  handleEvents(events: GameEvent[]): void; render(game: Game, seconds: number, input: object): void;
  pick(x: number, y: number): Soldier | null; screenToWorld(x: number, y: number): { x: number };
}
interface Engine {
  Game: new (options: object) => Game;
  Renderer: new (canvas: HTMLCanvasElement) => Renderer;
  Governor: new (options: object) => { step: number; frame(milliseconds: number): boolean };
  STEPS: object[];
}

let loading: Promise<Engine> | undefined;
/** 190 KB, and only once somebody wants to play. */
const loadEngine = () => loading ??= (import(/* @vite-ignore */ new URL(`${home}engine.js`, location.href).href) as Promise<Engine>).catch(error => { loading = undefined; throw error; });

type State = 'ready' | 'loading' | 'playing' | 'over';

function mount(root: HTMLElement) {
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const canvas = find<HTMLCanvasElement>('canvas');
  const call = find('.ridgefront-call');
  const start = find<HTMLButtonElement>('[data-start]');
  const maps = find<HTMLFieldSetElement>('.ridgefront-maps');
  const pages = [...root.querySelectorAll<HTMLElement>('[data-page]')];
  const cards = [...root.querySelectorAll<HTMLButtonElement>('[data-train]')];
  const walls = { player: find('[data-wall=player]'), enemy: find('[data-wall=enemy]') };
  const pauseButton = find<HTMLButtonElement>('[data-pause]');

  let battle: Battle = battles[0];
  let engine: Engine;
  let renderer: Renderer | undefined;
  let governor: InstanceType<Engine['Governor']>;
  let game: Game | undefined;
  let state: State = 'ready';
  let paused = false;
  let visible = false;
  let frame = 0;
  let last = 0;
  let endedAt = 0;
  let hudAt = 0;
  let spokeAt = 0;
  let stance = 'defend';
  let focus = 0;
  let focusAt = 0;
  let lookUntil = 0;
  let touchedAt = 0;
  const held = { move: 0, strike: false };

  const show = (page: string, focusOn?: string) => {
    pages.forEach(element => { element.inert = element.dataset.page !== page; });
    root.dataset.band = page;
    if (focusOn) root.querySelector<HTMLElement>(focusOn)?.focus({ preventScroll: true });
  };
  const say = (text: string) => { call.textContent = text; spokeAt = performance.now(); };
  const setState = (next: State) => { state = next; root.dataset.state = next; };

  /** The other two battlefields are only fetched when somebody reaches for them. */
  const fetchPoster = (id: string) => {
    const poster = root.querySelector<HTMLImageElement>(`[data-poster="${id}"]`);
    if (poster) poster.parentElement!.hidden = false;
    return poster?.decode().catch(() => {});
  };
  async function choose(id: string) {
    battle = battles.find(entry => entry.id === id) ?? battles[0];
    const { id: chosen } = battle;
    if (chosen !== root.dataset.battle) await fetchPoster(chosen);
    if (battle.id !== chosen) return;
    root.dataset.battle = battle.id;
    find('[data-foe]').textContent = battle.walls;
  }

  const bringBack = () => root.scrollIntoView({ block: 'start', behavior: motionEnabled() ? 'smooth' : 'instant' });
  function setPaused(value: boolean) {
    paused = value;
    root.dataset.paused = String(value);
    const label = value ? 'Carry on with the battle' : 'Pause the battle';
    pauseButton.setAttribute('aria-label', label);
    pauseButton.title = label;
    wake();
  }

  function order(next: string) {
    stance = next;
    game?.setStance('player', next);
    root.querySelectorAll('[data-stance]').forEach(button => button.setAttribute('aria-pressed', String((button as HTMLElement).dataset.stance === next)));
  }

  async function begin() {
    if (state === 'loading') return;
    setState('loading');
    // From here on the battlefield is settled: its art is on the way.
    maps.disabled = start.disabled = true;
    start.textContent = 'Raising the army…';
    try {
      engine = await loadEngine();
      renderer ??= new engine.Renderer(canvas);
      governor ??= new engine.Governor({ dpr: devicePixelRatio || 1 });
      await Promise.all([renderer.ensure(battle.map, battle.faction), document.fonts.load('700 16px "Reem Kufi"')]);
    } catch {
      setState('ready');
      maps.disabled = start.disabled = false;
      start.textContent = 'Try again';
      say('The battle couldn’t load. Check your connection, then try again.');
      return;
    }
    maps.disabled = start.disabled = false;
    start.textContent = 'Take command';
    const calm = !motionEnabled();
    // Nothing gory, and no shaking when somebody has asked for less motion.
    Object.assign(renderer.settings, { gore: false, shake: calm ? 0 : .6, reduceMotion: calm });
    renderer.setQuality(engine.STEPS[governor.step]);
    game = new engine.Game({ mode: 'drill', levelDef: battle.level, seed: (Math.random() * 1e9) | 0 });
    setState('playing');
    renderer.setGame(game);
    renderer.resize();
    focus = game.teams.player.fortress.x + 420;
    renderer.cam.x = renderer.cam.target = focus - renderer.view.w / 2;
    endedAt = lookUntil = focusAt = last = 0;
    held.move = 0;
    held.strike = false;
    order('defend');
    setPaused(false);
    show('orders', '[data-train]');
    // The field and the orders have to be on screen together.
    const box = root.getBoundingClientRect();
    if (box.top < 60 || box.bottom > innerHeight) bringBack();
    touchedAt = performance.now();
    say('Train soldiers, then attack. Break their walls before they break yours.');
    hud();
    wake();
  }

  function lead(id?: number) {
    if (!game || state !== 'playing') return;
    // The swordsman, spearman or rider nearest the enemy.
    const front = game.units.filter(unit => unit.team === 'player' && unit.def.combat && !unit.def.hero && !unit.dead && unit.type !== 'archer').sort((a, b) => b.x - a.x)[0];
    if (!game.control('player', id ?? front?.id ?? -1)) { say('Nobody is out on the field yet. Train someone first.'); return; }
    const type = game.units.find(unit => unit.id === game!.teams.player.controlled)?.type;
    const name = units.find(unit => unit.id === type)?.name.toLowerCase();
    find('[data-name]').textContent = name ? `You are ${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}` : 'You are out in front';
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'application');
    canvas.setAttribute('aria-label', 'The battlefield. Arrow keys move your soldier, space strikes, escape gives the army back.');
    show('lead');
    canvas.focus({ preventScroll: true });
  }
  function release(message = '') {
    if (!game) return;
    game.control('player', null);
    held.move = 0;
    held.strike = false;
    canvas.removeAttribute('tabindex');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'The battlefield');
    if (root.dataset.band === 'lead') show('orders', '[data-lead]');
    if (message) say(message);
  }

  function finish() {
    if (!game) return;
    const won = game.status === 'victory';
    const time = `${Math.floor(game.time / 60)}:${String(Math.floor(game.time % 60)).padStart(2, '0')}`;
    const { lost, kills } = game.teams.player.stats;
    find('[data-result]').textContent = won ? 'Their walls are down' : 'Your walls have fallen';
    find('[data-score]').textContent = `${time} on the field. You beat ${kills} of them and lost ${lost}.`;
    setState('over');
    say('');
    show('over', 'a');
  }

  /** Gold, cards and walls, a few times a second. */
  function hud() {
    if (!game) return;
    const { player, enemy } = game.teams;
    find('[data-gold]').textContent = String(Math.floor(player.gold));
    for (const card of cards) {
      const unit = units.find(entry => entry.id === card.dataset.train)!;
      const waiting = player.queues[unit.id]?.count ?? 0;
      card.classList.toggle('is-dear', player.gold < unit.cost);
      const badge = card.querySelector<HTMLElement>('[data-queue]')!;
      badge.hidden = !waiting;
      if (waiting) badge.firstElementChild!.textContent = `+${waiting}`;
    }
    for (const side of ['player', 'enemy'] as const) {
      const fort = game.teams[side].fortress;
      const left = Math.max(0, fort.hp / fort.maxHp);
      walls[side].style.setProperty('--left', left.toFixed(3));
      walls[side].setAttribute('aria-valuenow', String(Math.round(left * 100)));
    }
    if (stance === 'defend' && enemy.stats && game.time > 24 && performance.now() - spokeAt > 14000) say('Press Attack when you’re ready. Their walls won’t fall by themselves.');
  }

  /** Watches the fighting, or the men out in front, unless somebody is looking around. */
  function follow(seconds: number) {
    if (!game || !renderer || game.teams.player.controlled != null || last < lookUntil) return;
    if (last > focusAt) {
      focusAt = last + 900;
      const standing = game.units.filter(unit => unit.def.combat && !unit.dead && !unit.sheltered);
      const fighting = standing.filter(unit => unit.atk);
      const mine = standing.filter(unit => unit.team === 'player').sort((a, b) => b.x - a.x).slice(0, 5);
      const watch = game.status === 'playing' ? (fighting.length > 1 ? fighting : mine) : [];
      if (watch.length) focus = watch.reduce((sum, unit) => sum + unit.x, 0) / watch.length + (fighting.length > 1 ? 0 : renderer.view.w * .16);
      // Nobody should miss the elephant.
      const champion = standing.find(unit => champions.has(unit.type));
      if (watch.length && champion && mine[0] && champion.x - mine[0].x < renderer.view.w * .8) focus = focus * .4 + champion.x * .6;
      else if (game.status !== 'playing') focus = game.teams[game.status === 'victory' ? 'enemy' : 'player'].fortress.x;
    }
    renderer.cam.target += (focus - renderer.view.w / 2 - renderer.cam.target) * (1 - Math.exp(-seconds * 1.7));
  }

  function step(now: number) {
    frame = 0;
    if (!game || !renderer) return;
    // The battle moves 60 times a second, so a faster screen has nothing more to show.
    if (last && now - last < 10.5) return wake();
    // Someone who has walked away doesn't need a battle running.
    if (state === 'playing' && now - touchedAt > 180000) { setPaused(true); say('Paused while you were away.'); return; }
    const milliseconds = last ? now - last : 16;
    const seconds = Math.min(.05, milliseconds / 1000);
    last = now;
    if (governor.frame(milliseconds)) renderer.setQuality(engine.STEPS[governor.step]);
    game.setInput('player', { move: held.move, attack: held.strike });
    // The walls come down slowly enough to enjoy.
    const speed = endedAt && motionEnabled() ? .45 : 1;
    game.tick(seconds * speed);
    const events = game.drainEvents();
    renderer.handleEvents(events);
    for (const event of events) {
      if ((event.type === 'script' || event.type === 'heroes') && event.msg) say(event.msg);
      if (event.type === 'controlLost' && event.team === 'player') release('Your soldier fell. The army is yours again.');
    }
    follow(seconds);
    renderer.render(game, seconds * speed, {});
    if (game.status !== 'playing' && !endedAt) { endedAt = now; focusAt = 0; release(); }
    if (now - hudAt > 160) { hudAt = now; hud(); }
    if (call.textContent && now - spokeAt > 6500) call.textContent = '';
    if (endedAt && state === 'playing' && now - endedAt > 3200) finish();
    // Leave the fires burning for a while, then let the machine rest.
    if (endedAt && now - endedAt > 14000) return;
    wake();
  }
  function wake() {
    const run = game && (state === 'playing' || state === 'over') && !paused && visible && !document.hidden;
    if (run && !frame) frame = requestAnimationFrame(step);
    if (!run && frame) { cancelAnimationFrame(frame); frame = 0; }
    if (!run) last = 0;
  }

  for (const type of ['pointerdown', 'keydown']) root.addEventListener(type, () => { touchedAt = performance.now(); });
  root.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!button) return;
    const { train, stance: wanted } = button.dataset;
    if ('start' in button.dataset) begin();
    else if ('pause' in button.dataset) setPaused(!paused);
    else if ('lead' in button.dataset) lead();
    else if ('release' in button.dataset) release();
    else if ('again' in button.dataset) { game = undefined; wake(); setState('ready'); show('ready', '[data-start]'); }
    else if (wanted) { order(wanted); if (paused) setPaused(false); }
    else if (train && game) {
      if (!game.train('player', train).ok) say(game.teams.player.gold < units.find(unit => unit.id === train)!.cost ? 'Not enough gold yet. Your miners are working on it.' : 'The barracks are full. Send some of them out first.');
      hud();
    }
    // The battle waits while the field is off screen, so an order given from there has to bring it back.
    if (state === 'playing' && !paused && !visible) bringBack();
  });
  root.addEventListener('change', event => { const input = event.target as HTMLInputElement; if (input.name === 'ridgefront-battle') choose(input.value); });
  root.querySelectorAll<HTMLElement>('.ridgefront-maps label').forEach(label => label.addEventListener('pointerenter', () => { fetchPoster(label.querySelector('input')!.value); }, { once: true }));
  // Start fetching the engine as soon as somebody reaches for the button.
  start.addEventListener('pointerenter', () => { loadEngine().catch(() => {}); }, { once: true });

  // Hold to move or strike, by touch, mouse or keyboard.
  root.querySelectorAll<HTMLButtonElement>('[data-move], [data-strike]').forEach(button => {
    const set = (down: boolean) => { if (button.dataset.move) held.move = down ? Number(button.dataset.move) : 0; else held.strike = down; };
    button.addEventListener('pointerdown', event => { button.setPointerCapture(event.pointerId); set(true); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) button.addEventListener(type, () => set(false));
    button.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); set(true); } });
    button.addEventListener('keyup', event => { if (event.key === 'Enter' || event.key === ' ') set(false); });
    button.addEventListener('contextmenu', event => event.preventDefault());
  });
  const keys: Record<string, number> = { ArrowLeft: -1, a: -1, A: -1, ArrowRight: 1, d: 1, D: 1 };
  canvas.addEventListener('keydown', event => {
    if (game?.teams.player.controlled == null) return;
    if (event.key in keys) held.move = keys[event.key];
    else if (event.key === ' ') held.strike = true;
    else if (event.key === 'Escape') release();
    else return;
    event.preventDefault();
  });
  canvas.addEventListener('keyup', event => { if (keys[event.key] === held.move) held.move = 0; if (event.key === ' ') held.strike = false; });
  canvas.addEventListener('blur', () => { held.move = 0; held.strike = false; });

  // Drag to look along the field. Tap a soldier to fight as them.
  let grip: { x: number; from: number; moved: boolean } | undefined;
  canvas.addEventListener('pointerdown', event => {
    if (!renderer || !game) return;
    grip = { x: event.clientX, from: renderer.cam.target, moved: false };
    if (game.teams.player.controlled != null) held.strike = true;
    else canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (!grip || !renderer || !game || game.teams.player.controlled != null) return;
    const by = event.clientX - grip.x;
    if (Math.abs(by) > 6) grip.moved = true;
    if (!grip.moved) return;
    renderer.cam.target = grip.from - by * renderer.view.w / canvas.clientWidth;
    lookUntil = performance.now() + 3500;
  });
  canvas.addEventListener('pointerup', event => {
    held.strike = false;
    if (grip && !grip.moved && renderer && game && state === 'playing' && game.teams.player.controlled == null) {
      const box = canvas.getBoundingClientRect();
      const soldier = renderer.pick(event.clientX - box.left, event.clientY - box.top);
      if (soldier?.def.combat) lead(soldier.id);
    }
    grip = undefined;
  });
  canvas.addEventListener('pointercancel', () => { grip = undefined; held.strike = false; });

  new IntersectionObserver(entries => { visible = entries.at(-1)!.isIntersecting; wake(); }, { threshold: .25 }).observe(find('.ridgefront-field'));
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(() => {
    if (!renderer || state === 'ready') return;
    renderer.resize();
    // Resizing wipes the picture. A battle that is standing still has to be drawn once more.
    if (game && !frame) renderer.render(game, 0, {});
  }).observe(canvas);
  onPause(() => { if (state === 'playing') setPaused(true); });

  // Browsers remember which battlefield was picked before a reload.
  choose(root.querySelector<HTMLInputElement>('[name=ridgefront-battle]:checked')?.value ?? battles[0].id);
}

export const initializeRidgefront = () => document.querySelectorAll<HTMLElement>('[data-ridgefront]').forEach(mount);
