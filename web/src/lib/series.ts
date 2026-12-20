/** Display names for series whose stored labels are identifiers. Safe for client components. */
const NAMES: Record<string, string> = { secondskin: "Second Skin" };

export function seriesName(label?: string, id?: string): string {
  const raw = label ?? id ?? "";
  return NAMES[raw.toLowerCase()] ?? raw;
}

export function bookPosition(book: { readingOrder?: number; relationType?: string; seriesId?: string }): string {
  if (book.readingOrder) return `Book ${book.readingOrder}`;
  if (book.relationType) return book.relationType.charAt(0).toUpperCase() + book.relationType.slice(1);
  return book.seriesId ? "Companion story" : "Standalone";
}
