/** Turns the pages of the story's opening. The words, faces and weather all follow the current beat. */
function mount(root: HTMLElement) {
  const beats = [...root.querySelectorAll<HTMLElement>('[data-page]')];
  const felt = root.querySelector<HTMLElement>('.crosswinds-felt')!;
  const template = root.querySelector('template')!;
  /** The scene's paintings are only fetched for people who want to see it. */
  let scene: Promise<unknown> | undefined;
  const setScene = () => scene ??= (() => {
    template.replaceWith(template.content.cloneNode(true));
    const first = root.querySelectorAll<HTMLImageElement>('.crosswinds-scene > picture:first-child img, .crosswinds-dasha img');
    return Promise.race([Promise.all([...first].map(image => image.decode().catch(() => {}))), new Promise(done => { setTimeout(done, 1500); })]);
  })();
  const begin = root.querySelector('[data-to=pass]')!;
  for (const type of ['pointerenter', 'focus']) begin.addEventListener(type, setScene, { once: true });
  // Nothing moves while nobody can see it.
  new IntersectionObserver(entries => { root.toggleAttribute('data-away', !entries.at(-1)!.isIntersecting); }).observe(root);

  root.addEventListener('click', async event => {
    const to = (event.target as HTMLElement).closest<HTMLElement>('[data-to]')?.dataset.to;
    const next = beats.find(beat => beat.dataset.page === to);
    if (!next) return;
    await setScene();
    beats.forEach(beat => { beat.inert = beat !== next; });
    root.dataset.beat = to!;
    root.dataset.look = next.dataset.look ?? '';
    felt.textContent = next.dataset.felt ?? '';
    // The button that was pressed has gone, so the keyboard moves on to the next one.
    next.querySelector<HTMLElement>('button, a')?.focus({ preventScroll: true });
  });
}

export const initializeCrosswinds = () => document.querySelectorAll<HTMLElement>('[data-crosswinds]').forEach(mount);
