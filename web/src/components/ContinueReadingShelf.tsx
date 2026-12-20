"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { NovelSummary } from "@/types/novel";
import { coverImageUrl } from "@/lib/images";
import { loadBookmark, loadReadingState, READING_CHANGE_EVENT, type Bookmark } from "@/lib/reader-state";
import ResponsiveImage from "./ResponsiveImage";

type SavedRead = { novel: NovelSummary; bookmark: Bookmark; read: number };

export default function ContinueReadingShelf({ novels }: { novels: NovelSummary[] }) {
  const [saved, setSaved] = useState<SavedRead[]>([]);
  useEffect(() => {
    const update = () => setSaved(novels.flatMap((novel) => {
      const bookmark = loadBookmark(novel.slug);
      if (!bookmark) return [];
      const read = Object.values(loadReadingState(novel.slug).chapters).filter((chapter) => chapter.completed).length;
      return [{ novel, bookmark, read: Math.min(read, novel.chapterCount) }];
    }).sort((a, b) => b.bookmark.ts - a.bookmark.ts).slice(0, 4));
    update();
    window.addEventListener("storage", update);
    window.addEventListener("focus", update);
    window.addEventListener("pageshow", update);
    window.addEventListener(READING_CHANGE_EVENT, update);
    return () => { window.removeEventListener("storage", update); window.removeEventListener("focus", update); window.removeEventListener("pageshow", update); window.removeEventListener(READING_CHANGE_EVENT, update); };
  }, [novels]);
  if (!saved.length) return null;
  return (
    <section className="library-section library-continue" aria-labelledby="continue-heading">
      <div className="section-head">
        <div><p className="eyebrow">Your bookshelf</p><h2 id="continue-heading" className="section-title">Continue reading</h2></div>
        <p className="section-note">Progress is saved on this device.</p>
      </div>
      <ul className="continue-grid">
        {saved.map(({ novel, bookmark, read }) => {
          const percent = novel.chapterCount ? Math.round((read / novel.chapterCount) * 100) : 0;
          return (
            <li key={novel.slug}>
              <Link className="library-continue-book" href={`/novel/${novel.slug}/${encodeURIComponent(bookmark.chapterSlug)}/?resume=1`} prefetch={false}>
                <ResponsiveImage src={coverImageUrl(novel)} alt="" width={64} height={96} sizes="64px" />
                <span className="continue-copy">
                  <strong>{novel.title}</strong>
                  <span className="continue-chapter">{bookmark.chapterLabel}{bookmark.chapterTitle ? ` · ${bookmark.chapterTitle}` : ""}</span>
                  <span className="continue-progress" aria-hidden="true"><span style={{ width: `${percent}%` }} /></span>
                  <span className="continue-meta"><span>{read} of {novel.chapterCount} chapters read</span><span className="continue-action">Resume <span aria-hidden="true">→</span></span></span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
