import { motionEnabled, onPause } from './motion';

/**
 * A long exposure of a small night city. Every light is a point; while the
 * shutter is open its position (zoom) and size (focus) change, and each frame
 * adds more light to the same film. That is all a real long exposure does.
 */
type Movement = 'zoom' | 'focus' | 'both';
interface Light { x: number; y: number; r: number; c: number; a: number }
interface Pose { zoom: number; blur: number }

const palette = ['255 150 46', '255 98 26', '255 205 140', '38 200 188', '60 120 255', '255 52 84', '176 84 255'];
const exposureTime = 2600;
const steps = 156;
const ease = (t: number) => t * t * (3 - 2 * t);

function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Coordinates are in units of the frame height, measured from the lens axis. */
function buildCity(aspect: number) {
  const next = random(2022);
  const lights: Light[] = [];
  const towers: [number, number, number, number][] = [];
  const horizon = .2;
  const half = aspect / 2 + .1;
  for (let x = -half; x < half;) {
    const width = .055 + next() * .1;
    const centre = Math.abs(x + width / 2) / half;
    const height = (.16 + next() * .3) * (1 - centre * .35) + (next() > .8 ? .13 : 0);
    towers.push([x, horizon - height, width, height]);
    const tint = next() > .72 ? 3 : next() > .5 ? 2 : 0;
    const columns = Math.max(2, Math.round(width / .017));
    const rows = Math.round(height / .021);
    for (let row = 1; row < rows; row++) for (let column = 0; column < columns; column++) {
      if (next() > .42) continue;
      lights.push({ x: x + (column + .5) * width / columns, y: horizon - height + row * height / rows, r: .0019 + next() * .0013, c: next() > .9 ? 4 : tint, a: .35 + next() * .6 });
    }
    if (next() > .55) lights.push({ x: x + width / 2, y: horizon - height - .014, r: .0042, c: 5, a: 1 });
    x += width + .006 + next() * .02;
  }
  for (let x = -half; x < half; x += .044) {
    lights.push({ x, y: horizon + .012, r: .0052, c: next() > .25 ? 0 : 1, a: 1 });
  }
  for (let index = 0; index < 26; index++) {
    lights.push({ x: (next() - .5) * 2 * half, y: horizon + .03 + next() * .03, r: .004 + next() * .003, c: next() > .5 ? 5 : 2, a: .9 });
  }
  const count = lights.length;
  for (let index = 0; index < count; index++) {
    const light = lights[index];
    if (light.a < .7 && next() > .4) continue;
    lights.push({ x: light.x + (next() - .5) * .004, y: horizon + .06 + (horizon - light.y) * .72 + next() * .02, r: light.r * 1.1, c: light.c, a: light.a * .3 });
  }
  return { lights, towers };
}

function poseAt(movement: Movement, t: number): Pose {
  if (movement === 'zoom') return { zoom: 1 + ease(t) * 1.15, blur: 0 };
  if (movement === 'focus') return { zoom: 1 + t * .04, blur: ease(Math.min(1, Math.max(0, t - .1) / .62)) };
  // Four short pulls with a rest between them, then the focus ring opens.
  const phase = Math.min(.9999, t * 1.25) * 4;
  const pull = Math.floor(phase) + ease(Math.min(1, (phase % 1) * 1.7));
  return { zoom: 1 + pull * .24, blur: ease(Math.max(0, t - .72) / .28) * .5 };
}

function mount(root: HTMLElement) {
  const canvas = root.querySelector<HTMLCanvasElement>('.exposure-film')!;
  const camera = root.querySelector<HTMLElement>('.exposure-camera');
  const status = root.querySelector<HTMLElement>('[data-exposure-status]')!;
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-shutter]')];
  const context = canvas.getContext('2d');
  if (!context) return;
  const film = document.createElement('canvas');
  const paint = film.getContext('2d')!;
  let city = buildCity(1.6);
  let width = 0;
  let height = 0;
  let frame = 0;
  let opening = 0;
  let last: Movement | undefined;
  let current: Movement | undefined;
  /** Skip to the finished photograph instead of showing it build up. */
  let hurry = false;
  let started = false;
  const glows = palette.map(colour => {
    const glow = document.createElement('canvas');
    glow.width = glow.height = 64;
    const brush = glow.getContext('2d')!;
    const gradient = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, `rgb(${colour} / 1)`);
    gradient.addColorStop(.82, `rgb(${colour} / .8)`);
    gradient.addColorStop(1, `rgb(${colour} / 0)`);
    brush.fillStyle = gradient;
    brush.fillRect(0, 0, 64, 64);
    return glow;
  });
  const axis = () => [width * (width > height ? .54 : .5), height * (width > height ? .47 : .36)] as const;
  const unit = () => width > height ? height : height * .62;

  function resize() {
    const box = root.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, box.width < 700 ? 2 : 1.5);
    const nextWidth = Math.round(box.width * ratio);
    const nextHeight = Math.round(box.height * ratio);
    if (nextWidth === width && nextHeight === height) return false;
    width = canvas.width = film.width = nextWidth;
    height = canvas.height = film.height = nextHeight;
    city = buildCity(Math.max(1.1, width / unit() * 1.12));
    return true;
  }

  function sky() {
    paint.globalCompositeOperation = 'source-over';
    const gradient = paint.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#080b14');
    gradient.addColorStop(.55, '#131a2c');
    gradient.addColorStop(.68, '#1d2233');
    gradient.addColorStop(1, '#0a0d14');
    paint.fillStyle = gradient;
    paint.fillRect(0, 0, width, height);
    // Haze over the streets, so the towers stand against something.
    const [cx, cy] = axis();
    const glow = paint.createRadialGradient(0, 0, 0, 0, 0, 1);
    glow.addColorStop(0, '#c9803a66');
    glow.addColorStop(.45, '#7a3f5a33');
    glow.addColorStop(1, '#1a203800');
    paint.save();
    paint.globalCompositeOperation = 'lighter';
    paint.translate(cx, cy + unit() * .2);
    paint.scale(Math.max(width, height) * .62, unit() * .42);
    paint.fillStyle = glow;
    paint.fillRect(-1, -1, 2, 2);
    paint.restore();
  }

  /** Adds the light gathered between two moments to the film. */
  function gather(from: Pose, to: Pose, amount: number) {
    const [cx, cy] = axis();
    const scale = unit();
    // Screen, not add: bright areas roll off like film and keep their colour.
    paint.globalCompositeOperation = 'screen';
    paint.lineCap = 'round';
    // Faint structure: tower edges smear along with the lights.
    const travelled = Math.abs(to.zoom - from.zoom) > .0004;
    paint.strokeStyle = `rgb(110 150 172 / ${(travelled ? .05 : .008) * amount})`;
    paint.lineWidth = Math.max(1, scale * .0016);
    paint.beginPath();
    for (const [x, y, w, h] of city.towers) paint.rect(cx + x * scale * to.zoom, cy + y * scale * to.zoom, w * scale * to.zoom, h * scale * to.zoom);
    paint.stroke();
    if (travelled && to.blur < .02) {
      const paths = new Map<string, Path2D>();
      for (const light of city.lights) {
        const key = `${light.c}|${Math.round(light.r * 900)}|${Math.round(light.a * 5)}`;
        let path = paths.get(key);
        if (!path) paths.set(key, path = new Path2D());
        path.moveTo(cx + light.x * scale * from.zoom, cy + light.y * scale * from.zoom);
        path.lineTo(cx + light.x * scale * to.zoom, cy + light.y * scale * to.zoom);
      }
      for (const [key, path] of paths) {
        const [colour, radius, alpha] = key.split('|').map(Number);
        paint.strokeStyle = `rgb(${palette[colour]} / ${Math.min(1, alpha / 5 * .5 * amount)})`;
        paint.lineWidth = Math.max(1, radius / 900 * scale * 1.7 * to.zoom);
        paint.stroke(path);
      }
      return;
    }
    for (const light of city.lights) {
      const sharp = Math.max(.7, light.r * scale * to.zoom);
      const radius = sharp + to.blur * scale * (.007 + light.r * 3.6);
      const spread = Math.pow(sharp / radius, 1.7);
      paint.globalAlpha = Math.min(1, light.a * .3 * amount * spread);
      if (paint.globalAlpha < .0025) continue;
      paint.drawImage(glows[light.c], cx + light.x * scale * to.zoom - radius, cy + light.y * scale * to.zoom - radius, radius * 2, radius * 2);
    }
    paint.globalAlpha = 1;
  }

  const develop = () => context.drawImage(film, 0, 0);
  const rest: Pose = { zoom: 1, blur: 0 };

  /** The scene as the eye sees it, before the shutter opens. */
  function still() {
    sky();
    for (let index = 0; index < 5; index++) gather(rest, rest, 1);
    develop();
  }

  function finish(movement: Movement) {
    last = movement;
    current = undefined;
    root.dataset.state = 'done';
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.shutter === movement)));
    status.textContent = { zoom: 'The zoom ring turned. Each light became a streak.', focus: 'The focus ring turned. Each light opened into a disc.', both: 'Four short zooms, then a focus pull.' }[movement];
  }

  function expose(movement: Movement, animate = motionEnabled()) {
    hurry = !animate;
    cancelAnimationFrame(frame);
    clearTimeout(opening);
    resize();
    started = true;
    current = movement;
    root.dataset.state = 'exposing';
    root.dataset.live = 'true';
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.shutter === movement)));
    status.textContent = 'Shutter open';
    sky();
    for (let index = 0; index < 4; index++) gather(rest, rest, 1);
    let step = 0;
    let previous = poseAt(movement, 0);
    const begin = performance.now();
    const advance = (now: number) => {
      const goal = hurry ? Math.min(steps, step + 40) : Math.min(steps, Math.floor((now - begin) / exposureTime * steps));
      while (step < goal) {
        step++;
        const pose = poseAt(movement, step / steps);
        gather(previous, pose, 1);
        previous = pose;
      }
      if (!hurry || step >= steps) develop();
      const travel = Math.min(1, (previous.zoom - 1) / 1.1 + previous.blur * .8);
      if (!hurry) camera?.style.setProperty('--open', travel.toFixed(3));
      else if (step >= steps) camera?.style.setProperty('--open', '.6');
      if (step < steps) frame = requestAnimationFrame(advance);
      else finish(movement);
    };
    frame = requestAnimationFrame(advance);
  }

  buttons.forEach(button => button.addEventListener('click', () => expose(button.dataset.shutter as Movement)));
  onPause(() => {
    if (root.dataset.state === 'exposing') hurry = true;
    else if (current) expose(current, false);
  });
  resize();
  new ResizeObserver(() => {
    if (!resize() || !started) return;
    expose(current ?? last ?? 'both', false);
  }).observe(root);
  new IntersectionObserver((entries, observer) => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    if (started) return;
    // With motion off the poster already shows a finished photograph.
    if (!motionEnabled()) return;
    started = true;
    still();
    root.dataset.live = 'true';
    current = 'both';
    opening = window.setTimeout(() => expose('both'), 500);
  }, { threshold: .45 }).observe(root);
  root.dataset.ready = 'true';
}

export function initializeExposure() {
  document.querySelectorAll<HTMLElement>('[data-exposure]:not([data-ready])').forEach(mount);
}
