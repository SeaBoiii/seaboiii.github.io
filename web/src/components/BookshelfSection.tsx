"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type MouseEvent } from "react";
import type { LibraryEntry, NovelSummary, VisualNovel } from "@/types/novel";
import { coverImageUrl } from "@/lib/images";
import { chapterCount, primaryGenre, shortDuration } from "@/lib/genres";
import { requestLibraryFilter } from "@/lib/library-events";
import {
  addToMyList,
  loadBookmark,
  loadMyList,
  loadReadingState,
  MY_LIST_CHANGE_EVENT,
  READING_CHANGE_EVENT,
  removeFromMyList,
  resumeFollowingNovel,
  stopFollowingNovel,
  type Bookmark,
  type FollowSnapshot,
  type SavedListItem,
} from "@/lib/reader-state";
import { BookmarkIcon } from "./BookmarkButton";
import ResponsiveImage from "./ResponsiveImage";

type SavedRead = { novel: NovelSummary; bookmark: Bookmark; read: number };
type UnfollowUndo = { novel: NovelSummary; snapshot: FollowSnapshot };
type ListUndo = { entry: LibraryEntry; item: SavedListItem };

const isVisual = (entry: LibraryEntry): entry is VisualNovel => "format" in entry;

export default function BookshelfSection({
  novels,
  entries,
}: {
  novels: NovelSummary[];
  entries: LibraryEntry[];
}) {
  const [savedReads, setSavedReads] = useState<SavedRead[]>([]);
  const [myListItems, setMyListItems] = useState<LibraryEntry[]>([]);
  const [progressBySlug, setProgressBySlug] = useState<Record<string, { bookmark: Bookmark; read: number }>>({});
  const [unfollowUndo, setUnfollowUndo] = useState<UnfollowUndo | null>(null);
  const [listUndo, setListUndo] = useState<ListUndo | null>(null);

  const entryBySlug = useMemo(() => new Map(entries.map((entry) => [entry.slug, entry])), [entries]);

  useEffect(() => {
    const syncReading = () => {
      const reads: SavedRead[] = [];
      const progressMap: Record<string, { bookmark: Bookmark; read: number }> = {};
      for (const novel of novels) {
        const bookmark = loadBookmark(novel.slug);
        if (!bookmark) continue;
        const completed = Object.values(loadReadingState(novel.slug).chapters).filter((chapter) => chapter.completed).length;
        const read = Math.min(completed, novel.chapterCount);
        reads.push({ novel, bookmark, read });
        progressMap[novel.slug] = { bookmark, read };
      }
      reads.sort((a, b) => b.bookmark.ts - a.bookmark.ts);
      setSavedReads(reads.slice(0, 8));
      setProgressBySlug(progressMap);
    };

    const syncMyList = () => {
      const saved = loadMyList();
      const matched: LibraryEntry[] = [];
      for (const item of saved) {
        const entry = entryBySlug.get(item.slug);
        if (entry) matched.push(entry);
      }
      setMyListItems(matched);
    };

    const syncAll = () => {
      syncReading();
      syncMyList();
    };

    syncAll();
    window.addEventListener("storage", syncAll);
    window.addEventListener("focus", syncAll);
    window.addEventListener("pageshow", syncAll);
    window.addEventListener(READING_CHANGE_EVENT, syncReading);
    window.addEventListener(MY_LIST_CHANGE_EVENT, syncMyList);
    return () => {
      window.removeEventListener("storage", syncAll);
      window.removeEventListener("focus", syncAll);
      window.removeEventListener("pageshow", syncAll);
      window.removeEventListener(READING_CHANGE_EVENT, syncReading);
      window.removeEventListener(MY_LIST_CHANGE_EVENT, syncMyList);
    };
  }, [novels, entryBySlug]);

  const showContinue = savedReads.length > 0 || unfollowUndo !== null;
  const showMyList = myListItems.length > 0 || listUndo !== null;

  if (!showContinue && !showMyList) return null;

  function handleStopFollowing(novel: NovelSummary) {
    const snapshot = stopFollowingNovel(novel.slug);
    setUnfollowUndo({ novel, snapshot });
  }

  function handleUndoUnfollow() {
    if (!unfollowUndo) return;
    resumeFollowingNovel(unfollowUndo.novel.slug, unfollowUndo.snapshot);
    setUnfollowUndo(null);
  }

  function handleRemoveFromList(entry: LibraryEntry) {
    const removed = removeFromMyList(entry.slug);
    if (removed) setListUndo({ entry, item: removed });
  }

  function handleUndoRemoveFromList() {
    if (!listUndo) return;
    addToMyList(listUndo.entry.slug, listUndo.item.ts);
    setListUndo(null);
  }

  function openMyListInCatalogue(event: MouseEvent<HTMLAnchorElement>) {
    if (requestLibraryFilter({ saved: "1" })) event.preventDefault();
  }

  return (
    <div className="bookshelf-zone">
      {showContinue && (
        <section id="continue-reading" className="library-section library-continue" aria-labelledby="continue-heading">
          <div className="section-head">
            <div>
              <p className="eyebrow">Your bookshelf</p>
              <h2 id="continue-heading" className="section-title">Continue reading</h2>
            </div>
            <p className="section-note">Saved on this device. Remove a book to stop tracking it.</p>
          </div>
          {unfollowUndo && (
            <div className="shelf-notice" role="status" aria-live="polite">
              <span>
                Stopped following <strong>{unfollowUndo.novel.title}</strong> — progress tracking is off.
              </span>
              <span className="shelf-notice-actions">
                <button type="button" className="shelf-notice-undo" onClick={handleUndoUnfollow}>Undo</button>
                <button type="button" className="shelf-notice-close" aria-label="Dismiss notice" onClick={() => setUnfollowUndo(null)}>×</button>
              </span>
            </div>
          )}
          {savedReads.length > 0 && (
            <ul className={`continue-grid ${savedReads.length > 3 ? "shelf-rail" : ""}`}>
              {savedReads.map(({ novel, bookmark, read }) => {
                const percent = novel.chapterCount ? Math.round((read / novel.chapterCount) * 100) : 0;
                return (
                  <li key={novel.slug} className="shelf-card-item">
                    <Link className="library-continue-book" href={`/novel/${novel.slug}/${encodeURIComponent(bookmark.chapterSlug)}/?resume=1`} prefetch={false}>
                      <ResponsiveImage src={coverImageUrl(novel)} alt="" width={64} height={96} sizes="64px" />
                      <span className="continue-copy">
                        <strong className="shelf-card-title">{novel.title}</strong>
                        <span className="continue-chapter">{bookmark.chapterLabel}{bookmark.chapterTitle ? ` · ${bookmark.chapterTitle}` : ""}</span>
                        <span className="continue-progress" aria-hidden="true"><span style={{ width: `${percent}%` }} /></span>
                        <span className="continue-meta">
                          <span>{read} of {novel.chapterCount} read</span>
                          <span className="continue-action">Resume <span aria-hidden="true">→</span></span>
                        </span>
                      </span>
                    </Link>
                    <button
                      type="button"
                      className="shelf-card-dismiss"
                      aria-label={`Stop following ${novel.title}`}
                      title="Stop following — remove and stop tracking progress"
                      onClick={() => handleStopFollowing(novel)}
                    >
                      <CloseIcon />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {showMyList && (
        <section
          id="my-list"
          className={`library-section library-mylist ${showContinue ? "library-mylist-stacked" : ""}`}
          aria-labelledby="mylist-heading"
        >
          <div className="section-head">
            <div>
              <p className="eyebrow">{showContinue ? "Saved for later" : "Your bookshelf"}</p>
              <h2 id="mylist-heading" className="section-title">
                My list{myListItems.length > 0 && <span className="section-count">{myListItems.length}</span>}
              </h2>
            </div>
            <a href="/novel/?saved=1#collection" className="text-link" onClick={openMyListInCatalogue}>
              View in catalogue <span aria-hidden="true">→</span>
            </a>
          </div>
          {listUndo && (
            <div className="shelf-notice" role="status" aria-live="polite">
              <span>
                Removed <strong>{listUndo.entry.title}</strong> from My list.
              </span>
              <span className="shelf-notice-actions">
                <button type="button" className="shelf-notice-undo" onClick={handleUndoRemoveFromList}>Undo</button>
                <button type="button" className="shelf-notice-close" aria-label="Dismiss notice" onClick={() => setListUndo(null)}>×</button>
              </span>
            </div>
          )}
          {myListItems.length > 0 && (
            <ul className={`continue-grid mylist-grid ${myListItems.length > 3 ? "shelf-rail" : ""}`}>
              {myListItems.map((entry) => {
                const visual = isVisual(entry);
                const reading = !visual ? progressBySlug[entry.slug] : undefined;
                const href = visual
                  ? entry.url
                  : reading
                    ? `/novel/${entry.slug}/${encodeURIComponent(reading.bookmark.chapterSlug)}/?resume=1`
                    : `/novel/${entry.slug}/`;
                const subtitle = visual
                  ? `Visual novel · ${shortDuration(entry.readingMinutes, "play")}`
                  : `${primaryGenre(entry.genre)} · ${shortDuration(entry.readingMinutes)}`;
                const metaLeft = visual
                  ? (entry.highlights[0] ?? "Plays in browser")
                  : reading
                    ? `${reading.read} of ${entry.chapterCount} read`
                    : chapterCount(entry.chapterCount);
                const actionText = visual ? "Play" : reading ? "Resume" : "Read";

                const cardBody = (
                  <>
                    <ResponsiveImage
                      src={coverImageUrl(entry)}
                      alt=""
                      width={64}
                      height={96}
                      sizes="64px"
                      className={visual ? "shelf-cover-visual" : undefined}
                    />
                    <span className="continue-copy">
                      <strong className="shelf-card-title">{entry.title}</strong>
                      <span className="continue-chapter">{subtitle}</span>
                      <span className="continue-meta mylist-meta">
                        <span>{metaLeft}</span>
                        <span className="continue-action">{actionText} <span aria-hidden="true">→</span></span>
                      </span>
                    </span>
                  </>
                );

                return (
                  <li key={entry.slug} className="shelf-card-item">
                    {visual ? (
                      <a className="library-continue-book library-mylist-book" href={href}>
                        {cardBody}
                      </a>
                    ) : (
                      <Link className="library-continue-book library-mylist-book" href={href} prefetch={false}>
                        {cardBody}
                      </Link>
                    )}
                    <button
                      type="button"
                      className="shelf-card-dismiss shelf-card-bookmark is-saved"
                      aria-label={`Remove ${entry.title} from My list`}
                      title="Remove from My list"
                      onClick={() => handleRemoveFromList(entry)}
                    >
                      <BookmarkIcon filled size={14} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}
