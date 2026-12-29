/** Reading progress, unfollowed novels, and My list bookmarks stay on this device; legacy bookmark keys remain compatible. */
export const READING_CHANGE_EVENT = "novel-reading-change";
export const MY_LIST_CHANGE_EVENT = "novel-mylist-change";

const UNFOLLOWED_KEY = "reading-unfollowed";
const MY_LIST_KEY = "library-my-list";
const SLUG_PATTERN = /^[A-Za-z0-9_-]+$/;
const MAX_LIST_ITEMS = 500;

export interface Bookmark {
  chapterSlug: string;
  chapterLabel: string;
  chapterTitle: string;
  ts: number;
  version?: 2;
  /** Position through this chapter, from zero to one. */
  progress?: number;
  /** Stable paragraph index and fractional position within it. */
  paragraph?: number;
  offset?: number;
  completed?: boolean;
}

export interface ChapterProgress {
  progress: number;
  completed: boolean;
  ts: number;
}

export interface ReadingState {
  version: 2;
  chapters: Record<string, ChapterProgress>;
}

export interface FollowSnapshot {
  bookmark: Bookmark | null;
  readingState: ReadingState;
}

export interface SavedListItem {
  slug: string;
  ts: number;
}

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function finite(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function validSlug(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 200 && SLUG_PATTERN.test(value);
}

export function clampProgress(value: unknown): number {
  return Math.max(0, Math.min(1, finite(value)));
}

/** Reject malformed records instead of following arbitrary stored paths. */
export function validateBookmark(value: unknown): Bookmark | null {
  if (!object(value) || typeof value.chapterSlug !== "string" ||
      !SLUG_PATTERN.test(value.chapterSlug)) return null;
  if (typeof value.chapterLabel !== "string" || typeof value.chapterTitle !== "string") return null;
  const bookmark: Bookmark = {
    version: 2,
    chapterSlug: value.chapterSlug,
    chapterLabel: value.chapterLabel.slice(0, 200),
    chapterTitle: value.chapterTitle.slice(0, 1000),
    ts: Math.max(0, finite(value.ts)),
    progress: clampProgress(value.progress),
    completed: value.completed === true,
  };
  if (typeof value.paragraph === "number" && Number.isFinite(value.paragraph) && value.paragraph >= 0) {
    bookmark.paragraph = Math.min(100000, Math.floor(value.paragraph));
    bookmark.offset = clampProgress(value.offset);
  }
  return bookmark;
}

function read(key: string): unknown {
  try {
    if (typeof window === "undefined") return null;
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    if (typeof window === "undefined") return false;
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function remove(key: string): void {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(key);
  } catch {
    // Private browsing and blocked storage must not interrupt reading.
  }
}

function notify(novelSlug: string) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(READING_CHANGE_EVENT, { detail: { novelSlug } }));
  }
}

function notifyMyList(slug: string) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(MY_LIST_CHANGE_EVENT, { detail: { slug } }));
  }
}

function readRawBookmark(novelSlug: string): Bookmark | null {
  return validateBookmark(read(`bookmark:${novelSlug}`));
}

function readRawReadingState(novelSlug: string): ReadingState {
  const raw = read(`reading-state:${novelSlug}`);
  const chapters: Record<string, ChapterProgress> = Object.create(null) as Record<string, ChapterProgress>;
  if (object(raw) && object(raw.chapters)) {
    for (const [slug, value] of Object.entries(raw.chapters)) {
      if (!SLUG_PATTERN.test(slug) || !object(value)) continue;
      chapters[slug] = {
        progress: clampProgress(value.progress),
        completed: value.completed === true,
        ts: Math.max(0, finite(value.ts)),
      };
    }
  }
  return { version: 2, chapters };
}

/** Novels the reader chose to stop following: neither tracked nor offered to resume. */
export function loadUnfollowedNovels(): string[] {
  const raw = read(UNFOLLOWED_KEY);
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (!validSlug(item) || seen.has(item)) continue;
    seen.add(item);
    result.push(item);
    if (result.length >= MAX_LIST_ITEMS) break;
  }
  return result;
}

export function isNovelUnfollowed(novelSlug: string): boolean {
  if (!validSlug(novelSlug)) return false;
  return loadUnfollowedNovels().includes(novelSlug);
}

/**
 * Stops tracking reading progress for a novel and clears its saved place.
 * Returns the previous progress so an inline Undo action can restore it.
 */
export function stopFollowingNovel(novelSlug: string): FollowSnapshot {
  const snapshot: FollowSnapshot = {
    bookmark: readRawBookmark(novelSlug),
    readingState: readRawReadingState(novelSlug),
  };
  if (!validSlug(novelSlug) || typeof window === "undefined") return snapshot;
  const current = loadUnfollowedNovels();
  if (!current.includes(novelSlug)) {
    write(UNFOLLOWED_KEY, [novelSlug, ...current].slice(0, MAX_LIST_ITEMS));
  }
  remove(`bookmark:${novelSlug}`);
  remove(`reading-state:${novelSlug}`);
  notify(novelSlug);
  return snapshot;
}

/** Re-enables reading tracking for a previously unfollowed novel, optionally restoring a snapshot. */
export function resumeFollowingNovel(novelSlug: string, snapshot?: FollowSnapshot): void {
  if (!validSlug(novelSlug) || typeof window === "undefined") return;
  const remaining = loadUnfollowedNovels().filter((slug) => slug !== novelSlug);
  if (remaining.length) write(UNFOLLOWED_KEY, remaining);
  else remove(UNFOLLOWED_KEY);
  if (snapshot?.bookmark) {
    const valid = validateBookmark(snapshot.bookmark);
    if (valid) write(`bookmark:${novelSlug}`, valid);
  }
  if (snapshot?.readingState && Object.keys(snapshot.readingState.chapters).length > 0) {
    write(`reading-state:${novelSlug}`, snapshot.readingState);
  }
  notify(novelSlug);
}

export function loadBookmark(novelSlug: string): Bookmark | null {
  if (isNovelUnfollowed(novelSlug)) return null;
  return readRawBookmark(novelSlug);
}

export function saveBookmark(novelSlug: string, value: Bookmark): void {
  if (isNovelUnfollowed(novelSlug)) return;
  const bookmark = validateBookmark(value);
  if (!bookmark || typeof window === "undefined") return;
  if (write(`bookmark:${novelSlug}`, bookmark)) {
    notify(novelSlug);
  }
}

export function loadReadingState(novelSlug: string): ReadingState {
  if (isNovelUnfollowed(novelSlug)) {
    return { version: 2, chapters: Object.create(null) as Record<string, ChapterProgress> };
  }
  return readRawReadingState(novelSlug);
}

export function saveReadingProgress(novelSlug: string, chapterSlug: string, value: ChapterProgress): void {
  if (typeof window === "undefined" || !SLUG_PATTERN.test(chapterSlug) || isNovelUnfollowed(novelSlug)) return;
  const state = readRawReadingState(novelSlug);
  const previous = state.chapters[chapterSlug];
  state.chapters[chapterSlug] = {
    progress: Math.max(previous?.progress ?? 0, clampProgress(value.progress)),
    completed: previous?.completed === true || value.completed === true,
    ts: Math.max(0, finite(value.ts, Date.now())),
  };
  if (write(`reading-state:${novelSlug}`, state)) {
    notify(novelSlug);
  }
}

export function markChapterRead(novelSlug: string, chapterSlug: string): void {
  saveReadingProgress(novelSlug, chapterSlug, { progress: 1, completed: true, ts: Date.now() });
}

/** Reader-curated My list bookmarks (supports both novels and visual novels). */
export function loadMyList(): SavedListItem[] {
  const raw = read(MY_LIST_KEY);
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const items: SavedListItem[] = [];
  for (const entry of raw) {
    if (validSlug(entry)) {
      if (seen.has(entry)) continue;
      seen.add(entry);
      items.push({ slug: entry, ts: 0 });
    } else if (object(entry) && validSlug(entry.slug)) {
      if (seen.has(entry.slug)) continue;
      seen.add(entry.slug);
      items.push({ slug: entry.slug, ts: Math.max(0, finite(entry.ts)) });
    }
    if (items.length >= MAX_LIST_ITEMS) break;
  }
  return items.sort((a, b) => b.ts - a.ts);
}

export function loadMyListSlugs(): Set<string> {
  return new Set(loadMyList().map((item) => item.slug));
}

export function isInMyList(slug: string): boolean {
  if (!validSlug(slug)) return false;
  return loadMyList().some((item) => item.slug === slug);
}

export function addToMyList(slug: string, ts = Date.now()): void {
  if (!validSlug(slug) || typeof window === "undefined") return;
  const current = loadMyList().filter((item) => item.slug !== slug);
  const next = [{ slug, ts: Math.max(0, finite(ts, Date.now())) }, ...current].slice(0, MAX_LIST_ITEMS);
  if (write(MY_LIST_KEY, next)) {
    notifyMyList(slug);
  }
}

export function removeFromMyList(slug: string): SavedListItem | null {
  if (!validSlug(slug) || typeof window === "undefined") return null;
  const current = loadMyList();
  const removed = current.find((item) => item.slug === slug) ?? null;
  if (!removed) return null;
  const next = current.filter((item) => item.slug !== slug);
  if (next.length) write(MY_LIST_KEY, next);
  else remove(MY_LIST_KEY);
  notifyMyList(slug);
  return removed;
}

export function toggleMyList(slug: string): boolean {
  if (!validSlug(slug) || typeof window === "undefined") return false;
  if (isInMyList(slug)) {
    removeFromMyList(slug);
    return false;
  }
  addToMyList(slug);
  return true;
}
