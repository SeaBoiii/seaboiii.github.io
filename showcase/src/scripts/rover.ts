import { motionEnabled, onPause } from './motion';
import { plan, columns, rows, start, crates } from './rover-rules';

function mount(root: HTMLElement) {
  const board = root.querySelector<HTMLElement>('.rover-board')!;
  const unit = root.querySelector<HTMLElement>('.rover-unit')!;
  const status = root.querySelector<HTMLElement>('[data-rover-status]')!;
  const run = root.querySelector<HTMLButtonElement>('[data-rover-run]')!;
  const single = root.querySelector<HTMLButtonElement>('[data-rover-step]')!;
  const cells = [...root.querySelectorAll<HTMLElement>('[data-cell]')];
  const buttons = cells.filter((cell): cell is HTMLButtonElement => cell instanceof HTMLButtonElement);
  const rules = [...root.querySelectorAll<HTMLElement>('[data-rule]')];
  const blocked = new Set(crates);
  let mission = plan(blocked);
  let position = 0;
  let timer = 0;

  function place(x: number, y: number, heading: number) {
    unit.style.setProperty('--x', String(x));
    unit.style.setProperty('--y', String(y));
    unit.style.setProperty('--heading', `${heading * 90}deg`);
  }

  function halt() {
    clearInterval(timer);
    timer = 0;
    run.textContent = 'Run mission';
  }

  function reset() {
    halt();
    position = 0;
    mission = plan(blocked);
    cells.forEach(cell => cell.classList.remove('is-visited'));
    rules.forEach(rule => rule.classList.remove('is-active'));
    delete root.dataset.outcome;
    place(start.x, start.y, start.heading);
  }

  function advance() {
    const step = mission.steps[position];
    if (!step) return finish();
    position++;
    const { x, y, heading } = step.rover;
    place(x, y, heading);
    cells[y * columns + x].classList.add('is-visited');
    rules.forEach(rule => rule.classList.toggle('is-active', rule.dataset.rule === step.rule));
    if (position >= mission.steps.length) finish();
  }

  function finish() {
    halt();
    root.dataset.outcome = mission.outcome;
    const moves = mission.steps.filter(step => step.rule === 'drive').length;
    const turns = mission.steps.filter(step => step.rule.startsWith('turn')).length;
    status.textContent = mission.outcome === 'flag'
      ? `Reached the flag in ${moves} moves and ${turns} turns. Try blocking its path.`
      : mission.outcome === 'trapped'
        ? 'You boxed it in. Remove a crate to let it out.'
        : 'It is going in circles. These rules have no memory, so they cannot tell they have been here before.';
  }

  function begin() {
    if (position === 0 || position >= mission.steps.length) reset();
    status.textContent = 'Mission running.';
  }

  const complete = () => { while (position < mission.steps.length) advance(); };
  onPause(() => { if (timer) complete(); });
  run.addEventListener('click', () => {
    if (timer) { halt(); status.textContent = 'Paused.'; return; }
    begin();
    if (!motionEnabled()) { complete(); return; }
    run.textContent = 'Pause';
    advance();
    timer = window.setInterval(advance, 360);
  });
  single.addEventListener('click', () => {
    if (timer) halt();
    begin();
    advance();
    const active = rules.find(rule => rule.classList.contains('is-active'));
    if (position < mission.steps.length && active) status.textContent = `Step ${position}: ${active.querySelector('strong')!.textContent}.`;
  });
  root.querySelector('[data-rover-clear]')!.addEventListener('click', () => {
    blocked.clear();
    buttons.forEach(button => button.setAttribute('aria-pressed', 'false'));
    reset();
    status.textContent = 'The map is clear.';
  });

  board.addEventListener('click', event => {
    const cell = (event.target as Element).closest<HTMLButtonElement>('button[data-cell]');
    if (!cell) return;
    const key = cell.dataset.cell!;
    const adding = !blocked.has(key);
    if (adding) blocked.add(key); else blocked.delete(key);
    cell.setAttribute('aria-pressed', String(adding));
    rove(cell);
    reset();
    status.textContent = `${blocked.size} ${blocked.size === 1 ? 'crate' : 'crates'} on the map. Run the mission to see what changes.`;
  });

  // One tab stop for the whole map; arrow keys move within it.
  function rove(target: HTMLButtonElement) {
    buttons.forEach(button => { button.tabIndex = button === target ? 0 : -1; });
  }
  board.addEventListener('keydown', event => {
    const move = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[event.key];
    const cell = (event.target as Element).closest<HTMLElement>('[data-cell]');
    if (!move || !cell) return;
    event.preventDefault();
    let [x, y] = cell.dataset.cell!.split(',').map(Number);
    do { x += move[0]; y += move[1]; }
    while (x >= 0 && y >= 0 && x < columns && y < rows && !(cells[y * columns + x] instanceof HTMLButtonElement));
    const next = x >= 0 && y >= 0 && x < columns && y < rows ? cells[y * columns + x] : undefined;
    if (next instanceof HTMLButtonElement) { rove(next); next.focus(); }
  });

  rove(buttons[0]);
  reset();
  root.dataset.ready = 'true';
}

export function initializeRover() {
  document.querySelectorAll<HTMLElement>('[data-rover]:not([data-ready])').forEach(mount);
}
