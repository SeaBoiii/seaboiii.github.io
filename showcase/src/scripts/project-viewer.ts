import { initializeSamples } from './project-samples';

interface Entry { slug: string; title: string }

export function createProjectViewer(dialog: HTMLDialogElement) {
  const entries: Entry[] = JSON.parse(dialog.dataset.entries!);
  const cache = new Map<string, HTMLElement>();
  const slot = dialog.querySelector<HTMLElement>('[data-dialog-article]')!;
  const pending = dialog.querySelector<HTMLElement>('[data-dialog-pending]')!;
  const heading = pending.querySelector<HTMLElement>('h2')!;
  const status = pending.querySelector<HTMLElement>('[data-dialog-status]')!;
  const fallback = pending.querySelector<HTMLAnchorElement>('[data-dialog-fallback]')!;
  const retry = pending.querySelector<HTMLButtonElement>('[data-dialog-retry]')!;
  const count = dialog.querySelector<HTMLElement>('[data-dialog-count]')!;
  const close = dialog.querySelector<HTMLButtonElement>('[data-dialog-close]')!;
  const previous = dialog.querySelector<HTMLAnchorElement>('[data-previous]')!;
  const next = dialog.querySelector<HTMLAnchorElement>('[data-next-project]')!;
  let request: AbortController | undefined;

  function linkTo(link: HTMLAnchorElement, entry: Entry) {
    link.href = '/work/' + entry.slug + '/';
    link.dataset.projectOpen = entry.slug;
    link.querySelector('[data-name]')!.textContent = entry.title;
  }

  function display(article: HTMLElement, focus: boolean) {
    pending.hidden = true;
    slot.replaceChildren(article);
    initializeSamples(slot);
    const title = article.querySelector<HTMLElement>('.detail-title')!;
    dialog.setAttribute('aria-labelledby', title.id);
    if (focus) title.focus({ preventScroll: true });
  }

  async function load(entry: Entry) {
    const current = new AbortController();
    request = current;
    retry.hidden = true;
    status.textContent = 'Loading project details…';
    heading.focus({ preventScroll: true });
    try {
      const response = await fetch(fallback.href, { signal: current.signal });
      if (!response.ok) throw new Error('Project page unavailable');
      const html = await response.text();
      if (current.signal.aborted) return;
      const page = new DOMParser().parseFromString(html, 'text/html');
      const article = page.querySelector<HTMLElement>('[data-detail-slug]');
      if (article?.dataset.detailSlug !== entry.slug) throw new Error('Project details unavailable');

      // Standalone pages start at h1. Inside the homepage dialog the corresponding levels are h2 and h3.
      for (const original of article.querySelectorAll('h1, h2')) {
        const title = original.tagName === 'H1';
        const replacement = document.createElement(title ? 'h2' : 'h3');
        replacement.textContent = original.textContent;
        replacement.className = original.className;
        if (original.id) replacement.id = original.id;
        if (title) {
          replacement.id = 'dialog-' + entry.slug + '-title';
          replacement.tabIndex = -1;
        }
        original.replaceWith(replacement);
      }
      cache.set(entry.slug, article);
      display(article, pending.contains(document.activeElement));
    } catch {
      if (current.signal.aborted) return;
      status.textContent = 'The project details could not be loaded.';
      retry.hidden = false;
    }
  }

  function select(slug: string) {
    if (dialog.dataset.projectDialog === slug) return;
    const index = entries.findIndex(entry => entry.slug === slug);
    if (index < 0) return;
    request?.abort();
    const entry = entries[index];
    dialog.dataset.projectDialog = slug;
    count.textContent = 'Project file ' + String(index + 1).padStart(2, '0') + ' / ' + entries.length;
    close.setAttribute('aria-label', 'Close ' + entry.title);
    linkTo(previous, entries[(index + entries.length - 1) % entries.length]);
    linkTo(next, entries[(index + 1) % entries.length]);
    dialog.scrollTop = 0;
    const article = cache.get(slug);
    if (article) { display(article, true); return; }
    slot.replaceChildren();
    heading.textContent = entry.title;
    fallback.href = '/work/' + slug + '/';
    pending.hidden = false;
    dialog.setAttribute('aria-labelledby', heading.id);
    void load(entry);
  }

  retry.addEventListener('click', () => {
    const entry = entries.find(item => item.slug === dialog.dataset.projectDialog);
    if (entry) void load(entry);
  });
  return {
    has: (slug: string) => entries.some(entry => entry.slug === slug),
    select,
    clear() {
      request?.abort();
      request = undefined;
      delete dialog.dataset.projectDialog;
      slot.replaceChildren();
      pending.hidden = true;
      dialog.removeAttribute('aria-labelledby');
    },
  };
}
