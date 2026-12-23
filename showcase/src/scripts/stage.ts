import { announcePause } from './motion';

const clamp = (value: number) => Math.max(0, Math.min(1, value));

/**
 * Lights, scroll progress and the motion preference for every page.
 * Everything here is an enhancement: the HTML and CSS stand on their own.
 */
export function initializeStage() {
  const html = document.documentElement;
  const toggle = document.querySelector<HTMLButtonElement>('[data-motion-toggle]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const wide = matchMedia('(min-width: 1024px) and (min-height: 640px)');
  const moving = () => html.dataset.motion !== 'off';
  const header = () => document.querySelector('.site-header')?.clientHeight ?? 68;

  // Old addresses: project pop-ups and the sideways reel are now ordinary pages and sections.
  const popup = location.hash.match(/^#project\/([a-z0-9-]+)$/)?.[1];
  if (popup) { location.replace(document.getElementById(popup) || popup === 'novels-library' ? `/work/${popup}/` : '#work'); return; }
  const moved: Record<string, string> = { '#project-index': 'work', '#experiments': 'work', '#writing': 'fiction' };
  const target = moved[location.hash] ?? location.hash.match(/^#stage-([a-z0-9-]+)$/)?.[1];
  if (target) location.replace(`#${document.getElementById(target) ? target : 'work'}`);

  // One lamp: the section in the middle of the window sets its colour.
  const navigation = [...document.querySelectorAll<HTMLAnchorElement>('[data-nav]')];
  const room = document.querySelector('.room');
  function shine(scene: string) {
    html.dataset.scene = scene;
    const lit = room?.lastElementChild as HTMLElement | null | undefined;
    if (!room || lit?.dataset.light === scene) return;
    const lamp = document.createElement('i');
    lamp.dataset.light = scene;
    room.append(lamp);
    // Racing down the page shouldn't leave a pile of lights fading at once.
    while (room.childElementCount > 3) room.firstElementChild!.remove();
    Promise.all(lamp.getAnimations().map(fade => fade.finished)).then(() => { while (lamp.previousElementSibling) lamp.previousElementSibling.remove(); }, () => {});
  }
  const light = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    shine((entry.target as HTMLElement).dataset.scene!);
    const current = entry.target.closest('section[id]')?.id;
    navigation.forEach(link => {
      if (link.dataset.nav === current) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  }), { rootMargin: '-50% 0px -50% 0px' });
  document.querySelectorAll('main [data-scene]').forEach(section => light.observe(section));

  const tracked = [...document.querySelectorAll<HTMLElement>('[data-progress]')];
  const from = document.querySelector<HTMLElement>('.handoff');
  const to = document.querySelector<HTMLElement>('[data-handoff-to]');
  let frame = 0;
  let route: { x: number; y: number; scale: number; end: number } | undefined;

  /** Where the hero's chip has to travel to become the one in the next section. */
  function measure() {
    route = undefined;
    if (!from || !to) return;
    from.style.removeProperty('transform');
    from.style.removeProperty('visibility');
    to.style.removeProperty('visibility');
    if (!wide.matches || !moving()) return;
    const a = from.getBoundingClientRect();
    const section = to.closest('section')!.getBoundingClientRect();
    const box = to.querySelector('.assembly')!;
    const sticky = to.closest<HTMLElement>('.silicon-pin')!;
    // Measured against the start of the section, before anything is pinned.
    const b = box.getBoundingClientRect();
    const pinned = sticky.getBoundingClientRect().top - section.top;
    route = {
      x: b.left + b.width / 2 - (a.left + a.width / 2),
      y: b.top - pinned + b.height / 2 - (a.top + a.height / 2),
      scale: b.width / a.width,
      end: section.top + scrollY - (parseFloat(getComputedStyle(sticky).top) || 0),
    };
  }

  function update() {
    frame = 0;
    if (!moving()) return;
    for (const element of tracked) {
      const box = element.getBoundingClientRect();
      if (box.bottom < -innerHeight || box.top > innerHeight * 2) continue;
      const progress = element.dataset.progress === 'pin' ? clamp(-(box.top - header()) / Math.max(1, box.height - innerHeight + header()))
        : element.dataset.progress === 'leave' ? clamp((scrollY) / Math.max(1, box.height))
        : clamp((innerHeight - box.top) / (innerHeight + box.height));
      element.style.setProperty('--progress', progress.toFixed(4));
    }
    if (route && from && to) {
      const t = clamp(scrollY / route.end);
      const eased = t * t * (3 - 2 * t);
      const arrived = t >= 1;
      from.style.visibility = arrived ? 'hidden' : 'visible';
      to.style.visibility = arrived ? 'visible' : 'hidden';
      from.style.transform = `translate(${route.x * eased}px, ${route.y * t}px) scale(${1 + (route.scale - 1) * eased})`;
    }
  }
  const schedule = () => { frame ||= requestAnimationFrame(update); };

  function syncToggle() {
    const label = moving() ? 'Pause motion' : 'Resume motion';
    toggle?.setAttribute('aria-pressed', String(!moving()));
    toggle?.setAttribute('aria-label', label);
    if (toggle) toggle.title = label;
  }
  function setMotion(enabled: boolean) {
    // Unpinning changes the page height, so hold on to whatever is being read.
    const anchor = document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest<HTMLElement>('main section, main article');
    const before = anchor?.getBoundingClientRect().top ?? 0;
    html.dataset.motion = enabled ? 'on' : 'off';
    syncToggle();
    if (anchor) {
      // The pinned section fills the window, so it belongs right under the header either way.
      const target = anchor.dataset.progress === 'pin' && before < header() ? header() : before;
      scrollBy({ top: anchor.getBoundingClientRect().top - target, behavior: 'instant' });
    }
    if (!enabled) tracked.forEach(element => element.style.removeProperty('--progress'));
    measure();
    update();
    if (!enabled) announcePause();
  }
  toggle?.addEventListener('click', () => {
    setMotion(!moving());
    try { localStorage.setItem('fieldbook-motion', html.dataset.motion!); } catch {}
  });
  reduced.addEventListener('change', () => {
    let saved: string | null = null;
    try { saved = localStorage.getItem('fieldbook-motion'); } catch {}
    if (!saved) setMotion(!reduced.matches);
  });

  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', () => { measure(); schedule(); }, { passive: true });
  document.fonts.ready.then(() => { measure(); schedule(); });
  syncToggle();
  measure();
  update();
  html.dataset.ready = 'true';
}
