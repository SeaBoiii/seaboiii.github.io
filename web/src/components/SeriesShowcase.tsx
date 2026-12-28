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

/** Series of the day, with every other series a tab away. */
export default function SeriesShowcase({ series, buildDay }: { series: SeriesSummary[]; buildDay: number }) {
  const day = useToday(buildDay);
  const featured = dailyPicks(series, (item) => item.id, day, 1, "series")[0];
  const [chosen, setChosen] = useState<string | null>(null);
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

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const keys: Record<string, number> = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: series.length - 1 };
    if (!(event.key in keys)) return;
    event.preventDefault();
    const next = (keys[event.key] + series.length) % series.length;
    setChosen(series[next].id);
    tabs.current[next]?.focus();
  }
  function showInCatalogue(event: MouseEvent<HTMLAnchorElement>) {
    if (requestLibraryFilter({ series: active.id })) event.preventDefault();
  }

  return (
    <section id="series" className="library-section series-showcase" aria-labelledby="series-heading" data-daily={day}>
      <div className="section-head">
        <div>
          <p className="eyebrow">Series of the day</p>
          <h2 id="series-heading" className="section-title">Stories that belong together</h2>
        </div>
        <p className="section-note">{series.length} series, each best read in order. A different series is featured every day.</p>
      </div>
      <div className="series-tabs" role="tablist" aria-label="Choose a series">
        {series.map((item, index) => {
          const selected = item.id === active.id;
          return (
            <button key={item.id} ref={(element) => { tabs.current[index] = element; }} type="button" role="tab" id={`series-tab-${item.id}`} aria-selected={selected} aria-controls="series-panel" tabIndex={selected ? 0 : -1} className="series-tab" onClick={() => setChosen(item.id)} onKeyDown={(event) => onKeyDown(event, index)}>
              {item.name}
              {item.id === featured.id && <span className="series-tab-today">Today</span>}
            </button>
          );
        })}
      </div>
      <div className="series-panel" role="tabpanel" id="series-panel" aria-labelledby={`series-tab-${active.id}`}>
        <div className="series-panel-intro">
          <h3>{active.name}</h3>
          <p className="series-panel-facts"><span>{active.books.length} books</span><span>{active.chapterCount.toLocaleString("en")} chapters</span><span>About {readingDuration(active.readingMinutes)}</span></p>
          {first.blurb && <p className="series-panel-blurb"><strong>Start with {first.title}.</strong> {first.blurb}</p>}
          <div className="button-row">
            <Link href={startHref} prefetch={false} className="btn btn-primary">Start the series</Link>
            <a href={`/novel/?series=${encodeURIComponent(active.id)}#collection`} className="btn btn-secondary" onClick={showInCatalogue}>Show in catalogue</a>
            {active.id === "three-steps-away" && <a href="/novel/three-steps-away/relationships/" className="text-link">Character atlas (spoilers) <span aria-hidden="true">↗</span></a>}
          </div>
        </div>
        <ol className="series-books" aria-label={`${active.name} reading order`}>
          {active.books.map((book) => (
            <li key={book.slug}>
              <Link href={`/novel/${book.slug}/`} prefetch={false} className="series-book">
                <span className="series-book-cover"><ResponsiveImage src={coverImageUrl(book)} alt="" sizes="(max-width: 600px) 38vw, 170px" /></span>
                <span className="series-book-position">{bookPosition(book)}</span>
                <span className="series-book-title">{book.title}</span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
