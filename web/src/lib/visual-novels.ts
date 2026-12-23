import fs from "node:fs";
import { VISUAL_NOVELS_PATH, splitCsv } from "./paths";
import { getAllNovels } from "./novels";
import type { VisualNovel } from "@/types/novel";

interface VisualNovelSource {
  slug: string;
  title: string;
  url: string;
  status: string;
  blurb: string;
  genre: string;
  tone: string;
  setting: string;
  playMinutes: number;
  highlights: string[];
  /** The text novel published just before it, which places it in the library's order. */
  releasedAfter: string;
}

/** Games with their own sites. They are listed beside the novels, newest first. */
export function getVisualNovels(): VisualNovel[] {
  const sources = JSON.parse(fs.readFileSync(VISUAL_NOVELS_PATH, "utf8")) as VisualNovelSource[];
  const novels = getAllNovels();
  return sources.map((source): VisualNovel => {
    const previous = novels.find((novel) => novel.slug === source.releasedAfter);
    if (!previous) throw new Error(`visual-novels.json: ${source.slug} is released after an unknown novel, ${source.releasedAfter}`);
    return {
      format: "visual",
      slug: source.slug,
      title: source.title,
      url: source.url,
      status: source.status,
      blurb: source.blurb,
      genre: splitCsv(source.genre),
      tone: splitCsv(source.tone),
      setting: splitCsv(source.setting),
      highlights: source.highlights,
      readingMinutes: source.playMinutes,
      releaseOrder: previous.releaseOrder + 0.5,
    };
  }).sort((a, b) => b.releaseOrder - a.releaseOrder);
}
