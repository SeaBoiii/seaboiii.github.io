import { studies, studyPath, type StudyWorld } from '../data/studies';

export function createStudyPlayer(frame: HTMLElement) {
  const stack = frame.querySelector<HTMLElement>('.study-stack')!;
  const space = frame.querySelector<HTMLElement>('.study-space')!;
  const slider = frame.querySelector<HTMLInputElement>('input')!;
  const title = frame.querySelector<HTMLElement>('[data-assembly-title]')!;
  const control = frame.querySelector<HTMLElement>('[data-assembly-control]')!;
  const parts = frame.querySelector<HTMLElement>('[data-assembly-parts]')!;
  const small = matchMedia('(max-width: 700px)');
  const pointer = matchMedia('(hover: hover) and (pointer: fine)');
  const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection;
  const canMove = () => document.documentElement.dataset.motion === 'on' && !connection?.saveData;
  const available = () => !document.hidden && document.documentElement.dataset.modal !== 'open';
  let wanted: StudyWorld = 'lens';
  let version = 0;
  let lastProgress = -1;
  let handPosition: number | undefined;
  let displayedProgress = .12;

  function pose(value: number) {
    displayedProgress = value;
    frame.style.setProperty('--spread', String(value));
    slider.value = String(Math.round(value * 100));
  }

  async function select(world: StudyWorld) {
    const token = ++version;
    const study = studies.find(item => item.world === world)!;
    const src = studyPath + study.file + (small.matches ? '-small' : '') + '.webp';
    const raster = new Image();
    raster.src = src;
    let fallback = false;
    try { await raster.decode(); } catch { fallback = true; }
    if (wanted !== world || version !== token) return;
    for (const image of stack.querySelectorAll('img')) {
      image.src = fallback ? '/showcase-assets/logos/' + study.fallback + '.webp' : src;
      image.previousElementSibling?.removeAttribute('srcset');
    }
    frame.dataset.fallback = String(fallback);
    frame.dataset.study = study.file;
    title.textContent = study.assembly;
    control.textContent = study.control;
    parts.textContent = study.parts;
    space.setAttribute('aria-label', fallback ? study.name : study.alt);
    slider.disabled = fallback;
    if (canMove() && available()) {
      stack.getAnimations().forEach(animation => animation.cancel());
      stack.animate([{ opacity: .25 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
    }
  }

  slider.addEventListener('input', () => {
    handPosition = Number(slider.value) / 100;
    frame.dataset.manual = 'false';
    pose(handPosition);
  });
  const resetTilt = () => {
    stack.style.removeProperty('--view-x');
    stack.style.removeProperty('--view-y');
  };
  space.addEventListener('pointermove', event => {
    if (!pointer.matches || !canMove() || !available()) return;
    const rect = space.getBoundingClientRect();
    stack.style.setProperty('--view-x', String((event.clientX - rect.left) / rect.width - .5));
    stack.style.setProperty('--view-y', String((event.clientY - rect.top) / rect.height - .5));
  }, { passive: true });
  space.addEventListener('pointerleave', resetTilt);
  window.addEventListener('portfolio:motion', resetTilt);
  connection?.addEventListener?.('change', resetTilt);
  small.addEventListener('change', () => void select(wanted));
  // If the first sheet fails, use the independently encoded identity artwork.
  const first = stack.querySelector('img')!;
  if (first.complete && !first.naturalWidth) void select(wanted);
  else first.addEventListener('error', () => { if (!version) void select(wanted); }, { once: true });

  return (world: StudyWorld, progress: number, manual: boolean, replay = false) => {
    if (!available()) return;
    const changed = wanted !== world;
    if (changed) { wanted = world; handPosition = undefined; void select(world); }
    if (replay || (!manual && Math.abs(progress - lastProgress) > .002 && canMove())) handPosition = undefined;
    lastProgress = progress;
    if (handPosition !== undefined) return;
    frame.dataset.manual = String(manual && canMove());
    // Keep enough separation at rest for the assembly to read as a single subject.
    const next = canMove() ? (manual ? .76 : .12 + .88 * progress) : .46;
    if (next !== displayedProgress) pose(next);
  };
}
