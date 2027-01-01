import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { NOVELS_ROOT, RELATIONSHIPS_PATH, splitCsv } from "./paths";
import { getChapterList } from "./chapters";
import { seriesName } from "./series";
import type { GalleryItem, Novel, NovelRelationship, NovelSummary, SeriesSummary } from "@/types/novel";

let cache: Novel[] | null = null;

function listNovelSlugs(): string[] {
  if (!fs.existsSync(NOVELS_ROOT)) return [];
  return fs
    .readdirSync(NOVELS_ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
}

function readRelationships(): Record<string, NovelRelationship> {
  try {
    const raw = fs.readFileSync(RELATIONSHIPS_PATH, "utf8");
    return JSON.parse(raw) as Record<string, NovelRelationship>;
  } catch {
    return {};
  }
}

function prettifySlug(slug: string): string {
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase() + w.slice(1))
    .join(" ");
}

function chapterStats(slug: string): { count: number; wordCount: number; readingMinutes: number; first?: string } {
  const chapters = getChapterList(slug);
  const wordCount = chapters.reduce((total, chapter) => total + chapter.wordCount, 0);
  return { count: chapters.length, wordCount, readingMinutes: Math.max(1, Math.ceil(wordCount / 220)), first: chapters[0]?.slug };
}

function readLegacyIndexOrder(): Map<string, number> {
  const order = new Map<string, number>();
  const legacyIndexPath = path.join(NOVELS_ROOT, "index.html");
  if (!fs.existsSync(legacyIndexPath)) return order;

  const html = fs.readFileSync(legacyIndexPath, "utf8");
  const hrefRegex = /href=["']\/novel\/([^"'\/]+)\/["']/gi;
  let m: RegExpExecArray | null;
  let idx = 0;
  while ((m = hrefRegex.exec(html)) !== null) {
    const slug = m[1].toLowerCase();
    if (!order.has(slug)) {
      order.set(slug, idx);
      idx += 1;
    }
  }
  return order;
}

export function getAllNovels(): Novel[] {
  if (cache) return cache;
  const relationships = readRelationships();
  const slugs = listNovelSlugs();
  const legacyOrder = readLegacyIndexOrder();

  const novels: Novel[] = slugs.map((slug) => {
    const indexPath = path.join(NOVELS_ROOT, slug, "index.md");
    let data: Record<string, unknown> = {};
    if (fs.existsSync(indexPath)) {
      const raw = fs.readFileSync(indexPath, "utf8");
      data = matter(raw).data as Record<string, unknown>;
    }

    const title =
      (data.Title as string) ||
      (data.title as string) ||
      prettifySlug(slug).replace(/ — Chapters$/i, "");
    const cleanTitle = title.replace(/\s*[—-]\s*Chapters\s*$/i, "").trim();

    const gallery = Array.isArray(data.gallery)
      ? (data.gallery as GalleryItem[]).filter((g) => g && g.url)
      : undefined;

    const rel = relationships[slug] ?? {};
    const stats = chapterStats(slug);

    return {
      slug,
      title: cleanTitle || prettifySlug(slug),
      status: (data.status as string) || "Incomplete",
      blurb: typeof data.blurb === "string" ? data.blurb.trim() : undefined,
      genre: splitCsv(data.genre),
      tone: splitCsv(data.tone),
      setting: splitCsv(data.setting),
      cover: typeof data.cover === "string" ? data.cover : undefined,
      gallery,
      order: typeof data.order === "number" ? data.order : 0,
      seriesId: rel.series_id,
      seriesLabel: rel.series_label,
      relationType: rel.relation_type,
      relatedTo: rel.related_to,
      readingOrder: rel.reading_order,
      chapterCount: stats.count,
      wordCount: stats.wordCount,
      readingMinutes: stats.readingMinutes,
      firstChapterSlug: stats.first,
      releaseOrder: 0,
      isNew: false,
    };
  });

  // Novel Wizard appends every new book to the end of the legacy index, so its
  // order is the publication order. File timestamps change on checkout and
  // cannot honestly represent publication dates. Folders not yet listed there
  // are the most recent additions.
  const listed = novels.filter((novel) => legacyOrder.has(novel.slug.toLowerCase()))
    .sort((a, b) => legacyOrder.get(a.slug.toLowerCase())! - legacyOrder.get(b.slug.toLowerCase())!);
  const unlisted = novels.filter((novel) => !legacyOrder.has(novel.slug.toLowerCase()))
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, "en") || a.slug.localeCompare(b.slug, "en"));
  // New Three Steps Away volumes share order 0. Keep other releases in their
  // existing slots while ordering these volumes by their registered sequence.
  const volumes = unlisted.filter((book) => book.seriesId === "three-steps-away")
    .sort((a, b) => (a.readingOrder ?? Infinity) - (b.readingOrder ?? Infinity));
  let volumeIndex = 0;
  const recent = unlisted.map((book) => book.seriesId === "three-steps-away" ? volumes[volumeIndex++]! : book);
  [...listed, ...recent].forEach((novel, index) => { novel.releaseOrder = index + 1; });

  // Newest first everywhere the library lists books.
  novels.sort((a, b) => b.releaseOrder - a.releaseOrder);
  novels.slice(0, 3).forEach((novel) => { novel.isNew = true; });
  cache = novels;
  return novels;
}

/** Strip gallery data before sending a list of books to client components. */
export function toSummary(novel: Novel): NovelSummary {
  const { gallery: _gallery, ...summary } = novel;
  return summary;
}

export function getAllSeries(): SeriesSummary[] {
  const novels = getAllNovels();
  const ids = Array.from(new Set(novels.map((novel) => novel.seriesId).filter((id): id is string => !!id)));
  return ids.map((id) => {
    const books = getNovelReadingSequence(novels.find((novel) => novel.seriesId === id)!);
    const wordCount = books.reduce((total, book) => total + book.wordCount, 0);
    return {
      id,
      name: seriesName(books[0].seriesLabel, id),
      books: books.map(toSummary),
      chapterCount: books.reduce((total, book) => total + book.chapterCount, 0),
      wordCount,
      readingMinutes: books.reduce((total, book) => total + book.readingMinutes, 0),
      latestRelease: Math.max(...books.map((book) => book.releaseOrder)),
    };
  }).sort((a, b) => b.latestRelease - a.latestRelease);
}

/** Books sharing the most genre and mood tags, excluding the book's own series. */
export function getSimilarNovels(novel: Novel, limit = 5): Novel[] {
  const own = new Set(getNovelReadingSequence(novel).map((book) => book.slug));
  const tags = (book: Novel) => new Set([...(book.genre ?? []), ...(book.tone ?? [])].map((tag) => tag.trim().toLowerCase()));
  const mine = tags(novel);
  return getAllNovels()
    .filter((book) => !own.has(book.slug))
    .map((book) => ({ book, score: [...tags(book)].filter((tag) => mine.has(tag)).length }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || b.book.releaseOrder - a.book.releaseOrder)
    .slice(0, limit)
    .map(({ book }) => book);
}

export function getNovel(slug: string): Novel | undefined {
  return getAllNovels().find((n) => n.slug === slug);
}

/** Explicit reading order takes priority; companion stories follow the main sequence. */
export function getNovelReadingSequence(novel: Novel): Novel[] {
  const all = getAllNovels();
  let sequence: Novel[];
  if (novel.seriesId) {
    sequence = all.filter((book) => book.seriesId === novel.seriesId);
  } else {
    const connected = new Set([novel.slug]);
    let found = true;
    while (found) {
      found = false;
      for (const book of all) {
        if (book.relatedTo && (connected.has(book.slug) || connected.has(book.relatedTo))) {
          if (!connected.has(book.slug) || !connected.has(book.relatedTo)) found = true;
          connected.add(book.slug);
          connected.add(book.relatedTo);
        }
      }
    }
    sequence = all.filter((book) => connected.has(book.slug));
  }
  return sequence.sort((a, b) => {
    if (a.readingOrder !== undefined || b.readingOrder !== undefined) {
      return (a.readingOrder ?? Number.MAX_SAFE_INTEGER) - (b.readingOrder ?? Number.MAX_SAFE_INTEGER)
        || a.title.localeCompare(b.title, "en");
    }
    if (a.relatedTo === b.slug) return 1;
    if (b.relatedTo === a.slug) return -1;
    return a.title.localeCompare(b.title, "en");
  });
}
