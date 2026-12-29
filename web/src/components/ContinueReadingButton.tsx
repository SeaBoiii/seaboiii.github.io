"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadBookmark, READING_CHANGE_EVENT, stopFollowingNovel, type Bookmark } from "@/lib/reader-state";

// Existing callers and saved bookmarks keep the same public API.
export { loadBookmark, saveBookmark } from "@/lib/reader-state";
export type { Bookmark } from "@/lib/reader-state";

export default function ContinueReadingButton({ novelSlug }: { novelSlug: string }) {
  const [bookmark, setBookmark] = useState<Bookmark | null>(null);

  useEffect(() => {
    const update = () => setBookmark(loadBookmark(novelSlug));
    update();
    window.addEventListener("storage", update);
    window.addEventListener("pageshow", update);
    window.addEventListener(READING_CHANGE_EVENT, update);
    return () => {
      window.removeEventListener("storage", update);
      window.removeEventListener("pageshow", update);
      window.removeEventListener(READING_CHANGE_EVENT, update);
    };
  }, [novelSlug]);

  if (!bookmark) return null;
  return (
    <span className="reader-continue-group">
      <Link
        href={`/novel/${novelSlug}/${bookmark.chapterSlug}/?resume=1`}
        prefetch={false}
        className="novel-button novel-button-secondary reader-continue"
        aria-label={`Continue ${bookmark.chapterLabel}${bookmark.chapterTitle ? `: ${bookmark.chapterTitle}` : ""}`}
      >
        <span>Continue reading</span>
        <span className="reader-continue-label">{bookmark.chapterLabel}</span>
        <span aria-hidden="true">↗</span>
      </Link>
      <button
        type="button"
        className="reader-unfollow-btn"
        aria-label="Stop following this novel"
        title="Stop following — remove from Continue reading and stop tracking progress"
        onClick={() => stopFollowingNovel(novelSlug)}
      >
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" />
        </svg>
      </button>
    </span>
  );
}
