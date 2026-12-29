"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import ResponsiveImage from "./ResponsiveImage";
import useToday from "./useToday";
import { coverImageUrl } from "@/lib/images";
import { dailyPicks } from "@/lib/daily";
import { readingDuration } from "@/lib/genres";
import { requestLibraryFilter } from "@/lib/library-events";
import { bookPosition } from "@/lib/series";
import type { SeriesSummary } from "@/types/novel";

const COLLAPSE_THRESHOLD = 5;
const PREVIEW_COUNT = 4;

/** Series of the day, with large series cleanly previewed in one tidy row and expandable on demand. */
export default function SeriesShowcase({ series, buildDay }: { series: SeriesSummary[]; buildDay: number }) {
  const day = useToday(buildDay);
  const featured = dailyPicks(series, (item) => item.id, day, 1, "series")[0];
  const [chosen, setChosen] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const active = series.find((item) => item.id === chosen) ?? featured;
  const activeIndex = active ? series.indexOf(active) : -1;

  // On narrow screens the tab row scrolls sideways; keep the selected series in view
  // without moving the page vertically.
  useEffect(() => {
    const tab = tabs.current[activeIndex];
    const row = tab?.parentElement;
    if (!tab || !row || row.scrollWidth <= row.clientWidth) return;
    const offset = tab.getBoundingClientRect().left - row.getBoundingClientRect().left;
    if (offset < 0 || offset + tab.offsetWidth > row.clientWidth) row.scrollLeft += offset - (row.clientWidth - tab.offsetWidth) / 2;
  }, [activeIndex]);

  if (!featured || !active) return null;
  const first = active.books[0];
  const startHref = first.firstChapterSlug ? `/novel/${first.slug}/${first.firstChapterSlug}/` : `/novel/${first.slug}/`;
  const hasMoreBooks = active.books.length > COLLAPSE_THRESHOLD;
  const isExpanded = expandedId === active.id;
  const visibleBooks = hasMoreBooks && !isExpanded ? active.books.slice(0, PREVIEW_COUNT) : active.books;
  const remainingBooks = hasMoreBooks ? active.books.slice(PREVIEW_COUNT) : [];
  const hasAtlas = series.some((item) => item.id === "three-steps-away");

  function selectSeries(id: string) {
    setChosen(id);
    if (expandedId && expandedId !== id) setExpandedId(null);
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const keys: Record<string, number> = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: series.length - 1 };
    if (!(event.key in keys)) return;
    event.preventDefault();
    const next = (keys[event.key] + series.length) % series.length;
    selectSeries(series[next].id);
    tabs.current[next]?.focus();
  }

  function showInCatalogue(event: MouseEvent<HTMLAnchorElement>) {
    if (requestLibraryFilter({ series: active.id })) event.preventDefault();
  }

  return (
    <section id="series" className="library-section series-showcase" aria-labelledby="series-heading" data-daily={day}>
      <div className="section-head">
        <div>
          <p className="eyebrow">Series</p>
          <h2 id="series-heading" className="section-title">Stories that belong together</h2>
        </div>
        <p className="section-note">{series.length} series, best read in order.</p>
      </div>
      <div className="series-tabs" role="tablist" aria-label="Choose a series">
        {series.map((item, index) => {
          const selected = item.id === active.id;
          return (
            <button
              key={item.id}
              ref={(element) => { tabs.current[index] = element; }}
              type="button"
              role="tab"
              id={`series-tab-${item.id}`}
              aria-selected={selected}
              aria-controls="series-panel"
              tabIndex={selected ? 0 : -1}
              className="series-tab"
              onClick={() => selectSeries(item.id)}
              onKeyDown={(event) => onKeyDown(event, index)}
            >
              <span>{item.name}</span>
              <span className="series-tab-count" aria-label={`${item.books.length} books`}>{item.books.length}</span>
              {item.id === featured.id && <span className="series-tab-today">Today</span>}
            </button>
          );
        })}
      </div>
      <div
        className={`series-panel ${isExpanded ? "series-panel-expanded" : ""}`}
        role="tabpanel"
        id="series-panel"
        aria-labelledby={`series-tab-${active.id}`}
      >
        <div className="series-panel-intro">
          <h3>{active.name}</h3>
          <p className="series-panel-facts">
            <span>{active.books.length} books</span>
            <span>{active.chapterCount.toLocaleString("en")} chapters</span>
            <span>About {readingDuration(active.readingMinutes)}</span>
          </p>
          {first.blurb && <p className="series-panel-blurb"><strong>Start with {first.title}.</strong> {first.blurb}</p>}
          <div className="button-row">
            <Link href={startHref} prefetch={false} className="btn btn-primary">Start Book 1</Link>
            <a href={`/novel/?series=${encodeURIComponent(active.id)}#collection`} className="btn btn-secondary" onClick={showInCatalogue}>
              {hasMoreBooks ? `Browse all ${active.books.length}` : "Show in catalogue"}
            </a>
          </div>
          {active.id === "three-steps-away" && (
            <p className="series-atlas-link">
              <a href="/novel/three-steps-away/relationships/" className="text-link">
                Character relationship atlas (spoilers) <span aria-hidden="true">↗</span>
              </a>
            </p>
          )}
        </div>

        <div className="series-books-area">
          {hasMoreBooks && isExpanded && (
            <div className="series-books-bar">
              <span>Showing all {active.books.length} books in reading order</span>
              <button type="button" className="series-collapse-btn" onClick={() => setExpandedId(null)}>
                Show fewer
              </button>
            </div>
          )}
          <ol
            className={`series-books ${hasMoreBooks && !isExpanded ? "series-books-preview" : ""}`}
            aria-label={`${active.name} reading order`}
          >
            {visibleBooks.map((book) => (
              <li key={book.slug}>
                <Link href={`/novel/${book.slug}/`} prefetch={false} className="series-book">
                  <span className="series-book-cover">
                    <ResponsiveImage src={coverImageUrl(book)} alt="" sizes="(max-width: 600px) 34vw, 155px" />
                  </span>
                  <span className="series-book-position">{bookPosition(book)}</span>
                  <span className="series-book-title">{book.title}</span>
                </Link>
              </li>
            ))}
            {hasMoreBooks && !isExpanded && (
              <li className="series-more-item">
                <button
                  type="button"
                  className="series-more-card"
                  onClick={() => setExpandedId(active.id)}
                  aria-expanded={false}
                  aria-label={`Show ${remainingBooks.length} more books in ${active.name} (all ${active.books.length} books)`}
                >
                  <span className="series-more-cover" aria-hidden="true">
                    <span className="series-more-fan">
                      {remainingBooks.slice(0, 3).map((book, idx) => (
                        <span key={book.slug} className={`series-fan-card series-fan-${idx}`}>
                          <ResponsiveImage src={coverImageUrl(book)} alt="" sizes="90px" />
                        </span>
                      ))}
                    </span>
                    <span className="series-more-badge">+{remainingBooks.length} more</span>
                    <span className="series-more-range">Books {PREVIEW_COUNT + 1}–{active.books.length}</span>
                  </span>
                  <span className="series-book-position">More in series</span>
                  <span className="series-book-title">View all {active.books.length} books</span>
                </button>
              </li>
            )}
          </ol>
        </div>
      </div>

      {hasAtlas && active.id !== "three-steps-away" && (
        <p className="series-atlas-footnote">
          Reading <strong>Three Steps Away</strong>?{" "}
          <a href="/novel/three-steps-away/relationships/" className="text-link">
            Explore the character relationship atlas (spoilers) <span aria-hidden="true">↗</span>
          </a>
        </p>
      )}
    </section>
  );
}
