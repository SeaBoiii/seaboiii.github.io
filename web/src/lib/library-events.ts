/** Lets links and the header search drive the catalogue without reloading the page. */
export const LIBRARY_FILTER_EVENT = "library:filter";

export type LibraryFilterRequest = Partial<Record<"q" | "format" | "genre" | "mood" | "series" | "length" | "status" | "saved" | "sort", string>>;

/**
 * Applies filters in place when the catalogue is on this page. Returns false
 * (leaving the link or form to navigate normally) everywhere else.
 */
export function requestLibraryFilter(detail: LibraryFilterRequest): boolean {
  if (typeof window === "undefined") return false;
  const catalogue = document.getElementById("collection");
  if (!catalogue || !catalogue.querySelector("[data-catalogue-ready='true']")) return false;
  window.dispatchEvent(new CustomEvent<LibraryFilterRequest>(LIBRARY_FILTER_EVENT, { detail }));
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  catalogue.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  return true;
}
