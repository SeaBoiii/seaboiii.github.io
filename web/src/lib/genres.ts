/** Broad shelves over the author's detailed genre tags. Safe for client components. */
export interface GenreShelf { key: string; label: string; pattern: RegExp }

export const GENRE_SHELVES: GenreShelf[] = [
  { key: "contemporary", label: "Contemporary romance", pattern: /contemporary romance|romantic comedy|workplace romance|campus romance|slow.burn romance|second.chance|fake.dating/ },
  { key: "drama", label: "Drama", pattern: /drama/ },
  { key: "celebrity", label: "Celebrity & music", pattern: /celebrity|k-pop|idol|music/ },
  { key: "speculative", label: "Sci-fi & speculative", pattern: /speculative|sci.?fi|cyber|time.?slip|dystopia|virtual|gaming/ },
  { key: "fantasy", label: "Fantasy", pattern: /fantasy|magical|myth/ },
  { key: "cross-cultural", label: "Cross-cultural", pattern: /cross.cultural|travel|long.distance/ },
  { key: "slice-of-life", label: "Slice of life", pattern: /slice.of.life|coming.of.age/ },
  { key: "thriller", label: "Thriller & suspense", pattern: /thriller|suspense|mystery|horror/ },
  { key: "faith", label: "Faith", pattern: /faith/ },
];

export function inShelf(genres: readonly string[] | undefined, key: string): boolean {
  const shelf = GENRE_SHELVES.find((item) => item.key === key);
  return !!shelf && (genres ?? []).some((genre) => shelf.pattern.test(genre.toLowerCase()));
}

/** Shelves that hold at least two books, in their curated order. */
export function availableShelves(novels: readonly { genre?: string[] }[]): (GenreShelf & { count: number })[] {
  return GENRE_SHELVES
    .map((shelf) => ({ ...shelf, count: novels.filter((novel) => inShelf(novel.genre, shelf.key)).length }))
    .filter((shelf) => shelf.count >= 2);
}

/** Sentence case, so tags entered as "Contemporary Romance" and "contemporary romance" match. */
export function sentenceCase(value: string): string {
  const text = value.trim().toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Readable primary genre for compact labels. */
export function primaryGenre(genres: readonly string[] | undefined): string {
  const first = genres?.[0]?.trim();
  return first ? sentenceCase(first) : "Fiction";
}

export function chapterCount(count: number): string {
  return `${count} ${count === 1 ? "chapter" : "chapters"}`;
}

export function readingDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours ? `${hours} hr${remainder ? ` ${remainder} min` : ""}` : `${minutes} min`;
}

/** Rounded length used in compact cards, e.g. "4 hr read". */
export function shortDuration(minutes: number, action = "read"): string {
  if (minutes < 60) return `${minutes} min ${action}`;
  const hours = Math.round(minutes / 30) / 2;
  return `${hours % 1 ? hours.toFixed(1) : hours} hr ${action}`;
}
