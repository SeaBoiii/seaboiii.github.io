import { motionEnabled, onPause } from './motion';
import { describe, nearest, shapes, sketch, type Example, type Stroke } from './shape-model';

const space = 200;

/** Repeatable starting examples, so every visitor begins with the same model. */
function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

function trace(context: CanvasRenderingContext2D, strokes: Stroke[], scale: number) {
  for (const stroke of strokes) {
    context.beginPath();
    stroke.forEach(([x, y], index) => index ? context.lineTo(x * scale, y * scale) : context.moveTo(x * scale, y * scale));
    if (stroke.length === 1) context.lineTo(stroke[0][0] * scale + .1, stroke[0][1] * scale);
    context.stroke();
  }
}

function mount(root: HTMLElement) {
  const pad = root.querySelector<HTMLCanvasElement>('[data-pad]')!;
  const context = pad.getContext('2d');
  if (!context) return;
  const hint = root.querySelector<HTMLElement>('[data-hint]')!;
  const guess = root.querySelector<HTMLElement>('[data-guess]')!;
  const guessLabel = root.querySelector<HTMLElement>('[data-guess-label]')!;
  const note = root.querySelector<HTMLElement>('[data-sketch-note]')!;
  const teachers = [...root.querySelectorAll<HTMLButtonElement>('[data-teach]')];
  const examples: Example[] = [];
  const thumbnails: HTMLCanvasElement[] = [];
  let strokes: Stroke[] = [];
  let pointer: number | undefined;
  let playback = 0;
  let drawing: Stroke[] | undefined;

  function paint() {
    const scale = pad.width / space;
    context!.clearRect(0, 0, pad.width, pad.height);
    context!.lineCap = context!.lineJoin = 'round';
    context!.strokeStyle = '#f4d294';
    context!.lineWidth = 5 * scale;
    trace(context!, strokes, scale);
  }

  function addExample(label: string, drawn: Stroke[]) {
    examples.push({ label, strokes: drawn, feature: describe(drawn) });
    const thumbnail = document.createElement('canvas');
    thumbnail.width = thumbnail.height = 88;
    const brush = thumbnail.getContext('2d')!;
    brush.lineCap = brush.lineJoin = 'round';
    brush.strokeStyle = '#f1eee7';
    brush.lineWidth = 4;
    trace(brush, drawn, 88 / space);
    thumbnails.push(thumbnail);
    root.querySelector(`[data-class="${label}"] [data-examples]`)!.append(thumbnail);
  }

  function classify() {
    const ranked = nearest(describe(strokes), examples);
    const closest = ranked[0];
    thumbnails.forEach((thumbnail, index) => {
      const place = ranked.slice(0, 3).findIndex(item => item.index === index);
      thumbnail.dataset.rank = place < 0 ? '' : String(place + 1);
    });
    root.querySelectorAll<HTMLElement>('[data-class]').forEach(row => { row.dataset.match = String(row.dataset.class === closest.label); });
    guessLabel.textContent = 'Closest example is a';
    guess.textContent = closest.label;
    teachers.forEach(button => { button.disabled = false; });
  }

  function clear() {
    cancelAnimationFrame(playback);
    drawing = undefined;
    strokes = [];
    paint();
    hint.hidden = false;
    guessLabel.textContent = `It has seen ${examples.length === 9 ? 'nine' : examples.length} drawings`;
    guess.textContent = 'What will you draw?';
    thumbnails.forEach(thumbnail => { thumbnail.dataset.rank = ''; });
    root.querySelectorAll<HTMLElement>('[data-class]').forEach(row => { row.dataset.match = 'false'; });
    teachers.forEach(button => { button.disabled = true; });
  }

  function draw(shape: string) {
    clear();
    hint.hidden = true;
    const finished = sketch(shape);
    const complete = () => { drawing = undefined; strokes = finished; paint(); classify(); };
    if (!motionEnabled()) { complete(); return; }
    drawing = finished;
    const total = finished[0].length;
    const begin = performance.now();
    const step = (now: number) => {
      const shown = Math.min(total, Math.ceil((now - begin) / 620 * total) + 1);
      strokes = [finished[0].slice(0, shown)];
      paint();
      if (shown < total) playback = requestAnimationFrame(step); else complete();
    };
    playback = requestAnimationFrame(step);
  }

  onPause(() => {
    if (!drawing) return;
    cancelAnimationFrame(playback);
    strokes = drawing;
    drawing = undefined;
    paint();
    classify();
  });

  const locate = (event: PointerEvent) => {
    const box = pad.getBoundingClientRect();
    return [(event.clientX - box.left) / box.width * space, (event.clientY - box.top) / box.height * space] as const;
  };
  pad.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer !== undefined) return;
    cancelAnimationFrame(playback);
    drawing = undefined;
    pointer = event.pointerId;
    pad.setPointerCapture(pointer);
    hint.hidden = true;
    strokes.push([locate(event)]);
    paint();
  });
  pad.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer) return;
    for (const sample of event.getCoalescedEvents?.() ?? [event]) strokes[strokes.length - 1].push(locate(sample));
    paint();
  });
  const release = (event: PointerEvent) => {
    if (event.pointerId !== pointer) return;
    pointer = undefined;
    const length = strokes.reduce((sum, stroke) => sum + stroke.length, 0);
    if (length > 6) classify();
  };
  pad.addEventListener('pointerup', release);
  pad.addEventListener('pointercancel', release);

  root.querySelector('[data-clear]')!.addEventListener('click', clear);
  root.querySelectorAll<HTMLButtonElement>('[data-draw]').forEach(button => button.addEventListener('click', () => draw(button.dataset.draw!)));
  teachers.forEach(button => button.addEventListener('click', () => {
    if (!strokes.length) return;
    const label = button.dataset.teach!;
    addExample(label, strokes.map(stroke => [...stroke]));
    note.textContent = label === 'Star'
      ? 'Now it knows one star. Clear the pad and draw another to test it.'
      : `Added to ${label.toLowerCase()}. It now compares against ${examples.length} drawings.`;
    classify();
  }));

  const next = seeded(20260);
  for (const shape of shapes.slice(0, 3)) for (let index = 0; index < 3; index++) addExample(shape, sketch(shape, next));
  clear();
  root.dataset.ready = 'true';
}

export function initializeSketch() {
  document.querySelectorAll<HTMLElement>('[data-sketch]:not([data-ready])').forEach(mount);
}
