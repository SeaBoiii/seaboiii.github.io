export interface GalleryItem {
  url: string;
  description?: string;
}

export type EpilogueType = "none" | "single" | "sequential" | "branching";

export interface ChapterMeta {
  novelSlug: string;
  slug: string;
  /** Raw front-matter title */
  title: string;
  /** Cleaned title with redundant prefix ("Chapter X -", "Epilogue -") stripped */
  displayTitle: string;
  order: number;
  isEpilogue: boolean;
  epilogueType: EpilogueType;
  /** sequential: "I"/"II"/"III"; branching: "A"/"B" */
  epilogueKey: string;
  /** Label shown in lists: "Chapter 1", "Epilogue", "Epilogue I", "Epilogue A" */
  label: string;
  /** Derived from the Markdown text; reading time is estimated at 220 words/minute. */
  wordCount: number;
  readingMinutes: number;
}

export interface Chapter extends ChapterMeta {
  html: string;
  prev?: ChapterMeta;
  next?: ChapterMeta;
  /** Sibling endings shown when epilogueType === "branching" */
  branchSiblings?: ChapterMeta[];
}

export interface Novel {
  slug: string;
  title: string;
  status: "Complete" | "Incomplete" | string;
  blurb?: string;
  genre?: string[];
  tone?: string[];
  setting?: string[];
  cover?: string;
  gallery?: GalleryItem[];
  order: number;
  // From novel_relationships.json
  seriesId?: string;
  seriesLabel?: string;
  relationType?: string;
  relatedTo?: string;
  readingOrder?: number;
  chapterCount: number;
  wordCount: number;
  readingMinutes: number;
  firstChapterSlug?: string;
  /** Publication position: 1 is the first novel published, higher numbers are newer. */
  releaseOrder: number;
  /** One of the three most recently published novels. */
  isNew: boolean;
}

/** Card data sent to the browser; galleries stay on book pages. */
export type NovelSummary = Omit<Novel, "gallery">;

/** An illustrated game with its own site. It has no chapters or book page here. */
export interface VisualNovel {
  format: "visual";
  slug: string;
  title: string;
  /** Where the game is played. */
  url: string;
  status: string;
  blurb: string;
  genre?: string[];
  tone?: string[];
  setting?: string[];
  cover?: undefined;
  seriesId?: undefined;
  seriesLabel?: undefined;
  highlights: string[];
  /** Length of one playthrough, so the length filter and sort treat both formats alike. */
  readingMinutes: number;
  releaseOrder: number;
}

/** Anything the catalogue lists. */
export type LibraryEntry = NovelSummary | VisualNovel;

export interface SeriesSummary {
  id: string;
  name: string;
  /** Books in suggested reading order. */
  books: NovelSummary[];
  chapterCount: number;
  wordCount: number;
  readingMinutes: number;
  /** Newest publication position among the series' books. */
  latestRelease: number;
}

export interface NovelRelationship {
  related_to?: string;
  relation_type?: string;
  series_id?: string;
  series_label?: string;
  reading_order?: number;
}
