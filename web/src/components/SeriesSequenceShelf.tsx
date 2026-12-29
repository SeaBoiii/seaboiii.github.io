"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { NovelSummary } from "@/types/novel";
import { coverImageUrl } from "@/lib/images";
import { bookPosition } from "@/lib/series";
import ResponsiveImage from "./ResponsiveImage";

export default function SeriesSequenceShelf({
  sequence,
  currentSlug,
  seriesTitle,
}: {
  sequence: NovelSummary[];
  currentSlug: string;
  seriesTitle: string;
}) {
  const isLong = sequence.length > 5;
  const [expanded, setExpanded] = useState(false);
  const railRef = useRef<HTMLOListElement>(null);
  const currentIndex = sequence.findIndex((book) => book.slug === currentSlug);

  useEffect(() => {
    if (!isLong || expanded || !railRef.current || currentIndex < 0) return;
    const activeItem = railRef.current.children[currentIndex] as HTMLElement | undefined;
    if (!activeItem) return;
    const rail = railRef.current;
    const targetLeft = activeItem.offsetLeft - (rail.clientWidth - activeItem.clientWidth) / 2;
    if (targetLeft > 0) rail.scrollLeft = targetLeft;
  }, [isLong, expanded, currentIndex]);

  function scrollRail(direction: -1 | 1) {
    const rail = railRef.current;
    if (!rail) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rail.scrollBy({ left: direction * Math.max(260, rail.clientWidth * 0.72), behavior: reduced ? "auto" : "smooth" });
  }

  return (
    <section className="book-reading-order" id="reading-order" aria-labelledby="reading-order-title">
      <div className="book-section-heading">
        <div>
          <p className="eyebrow">Stories that belong together</p>
          <h2 className="section-title" id="reading-order-title">{seriesTitle}</h2>
        </div>
        {isLong ? (
          <div className="book-sequence-controls">
            <span className="book-sequence-progress">
              Book {currentIndex + 1} of {sequence.length}
            </span>
            {!expanded && (
              <span className="book-sequence-arrows">
                <button type="button" aria-label="Scroll earlier books into view" onClick={() => scrollRail(-1)}>←</button>
                <button type="button" aria-label="Scroll later books into view" onClick={() => scrollRail(1)}>→</button>
              </span>
            )}
            <button type="button" className="book-sequence-toggle" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
              {expanded ? "Compact shelf" : `Show all ${sequence.length}`}
            </button>
          </div>
        ) : (
          <p>
            {sequence.some((book) => book.readingOrder !== undefined)
              ? "Suggested reading order. Companion stories can be explored alongside the main sequence."
              : "Begin with the original, then continue into its sequel."}
          </p>
        )}
      </div>
      <ol
        ref={railRef}
        className={`book-sequence-list ${isLong && !expanded ? "book-sequence-rail" : ""}`}
      >
        {sequence.map((book, index) => (
          <li key={book.slug}>
            <Link
              href={`/novel/${book.slug}/`}
              prefetch={false}
              aria-current={book.slug === currentSlug ? "page" : undefined}
              className="book-sequence-link"
            >
              <div className="book-sequence-cover">
                <ResponsiveImage src={coverImageUrl(book)} alt="" width={320} height={480} sizes="(max-width: 640px) 36vw, 170px" />
              </div>
              <div className="book-sequence-copy">
                <span>
                  {book.readingOrder ? `Book ${book.readingOrder}` : book.seriesId ? bookPosition(book) : `Book ${index + 1}`}
                  {book.slug === currentSlug ? " · You’re here" : ""}
                </span>
                <h3>{book.title}</h3>
              </div>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
