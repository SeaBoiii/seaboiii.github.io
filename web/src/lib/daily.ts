/**
 * Deterministic daily rotation, shared by the static build and the browser.
 *
 * The site is exported once, so "today" is decided in the reader's browser.
 * The same pure functions run at build time to pre-render a sensible default,
 * which keeps the page complete without JavaScript.
 */

export const DAY_MS = 86_400_000;

/** Whole days since 1 January 1970 for the calendar date in the local time zone. */
export function localDayNumber(date: Date = new Date()): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

/** Runs before first paint so CSS can tell whether pre-rendered picks are stale. */
export const DAY_BOOT_SCRIPT =
  "try{var d=new Date();document.documentElement.setAttribute('data-day',String(Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5)))}catch(e){}";

function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 0x01000193);
  }
  return value >>> 0;
}

function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const mod = (value: number, size: number) => ((value % size) + size) % size;

/** A stable shuffle: identical in every browser and independent of input order. */
export function seededOrder<T>(items: readonly T[], id: (item: T) => string, salt: string): T[] {
  const order = [...items].sort((a, b) => (id(a) < id(b) ? -1 : id(a) > id(b) ? 1 : 0));
  const next = random(hash(salt));
  for (let index = order.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(next() * (index + 1));
    [order[index], order[swap]] = [order[swap], order[index]];
  }
  return order;
}

/**
 * Today's picks. Each item leads exactly once per cycle, and consecutive days
 * never share a pick because the selections are spread evenly around the cycle.
 */
export function dailyPicks<T>(items: readonly T[], id: (item: T) => string, day: number, count: number, salt: string): T[] {
  const order = seededOrder(items, id, salt);
  if (order.length <= count) return order;
  const spacing = Math.floor(order.length / count);
  return Array.from({ length: count }, (_, index) => order[mod(day + index * spacing, order.length)]);
}

/** Formatted independently of the reader's locale so server and browser agree. */
export function formatDay(day: number): string {
  return new Date(day * DAY_MS).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}

/**
 * Hides pre-rendered picks only when JavaScript has reported a different day,
 * until the browser renders today's selection. A delayed reveal guarantees the
 * content still appears if the page script fails to load.
 */
export function staleDailyStyle(buildDay: number): string {
  return `html[data-day]:not([data-day="${buildDay}"]) [data-daily="${buildDay}"]{visibility:hidden;animation:daily-reveal 0s linear 3s forwards}`;
}
