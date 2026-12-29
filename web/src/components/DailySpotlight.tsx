"use client";

import Link from "next/link";
import BookmarkButton from "./BookmarkButton";
import ResponsiveImage from "./ResponsiveImage";
import useToday from "./useToday";
import { coverImageUrl, responsiveImageSources } from "@/lib/images";
import { dailyPicks, formatDay } from "@/lib/daily";
import { chapterCount, primaryGenre, readingDuration, sentenceCase } from "@/lib/genres";
import { bookPosition, seriesName } from "@/lib/series";
import type { NovelSummary } from "@/types/novel";

/** Three books featured for the reader's calendar day; tomorrow brings three others. */
export default function DailySpotlight({ novels, buildDay }: { novels: NovelSummary[]; buildDay: number }) {
  const day = useToday(buildDay);
  const [lead, ...also] = dailyPicks(novels, (novel) => novel.slug, day, 3, "spotlight");
  if (!lead) return null;
  const bookHref = `/novel/${lead.slug}/`;
  const readHref = lead.firstChapterSlug ? `/novel/${lead.slug}/${lead.firstChapterSlug}/` : bookHref;
  const tags = [...new Set([...(lead.genre ?? []).slice(0, 2), ...(lead.tone ?? []).slice(0, 2)].map(sentenceCase))].slice(0, 3);

  return (
    <section className="spotlight" aria-labelledby="spotlight-title" data-daily={day}>
      <div className="spotlight-backdrop" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={responsiveImageSources(coverImageUrl(lead)).src} alt="" decoding="async" />
      </div>
      <div className="spotlight-inner">
        <div className="spotlight-feature">
          <Link href={bookHref} prefetch={false} className="spotlight-cover" tabIndex={-1} aria-hidden="true">
            <ResponsiveImage src={coverImageUrl(lead)} alt="" sizes="(max-width: 767px) 46vw, 270px" loading="eager" fetchPriority="high" />
          </Link>
          <div className="spotlight-copy">
            <p className="eyebrow spotlight-eyebrow"><span className="spotlight-dot" aria-hidden="true" />Featured today <span className="spotlight-date">· {formatDay(day)}</span></p>
            <h2 id="spotlight-title" className="spotlight-title"><Link href={bookHref} prefetch={false}>{lead.title}</Link></h2>
            {lead.seriesId && <p className="spotlight-series">{seriesName(lead.seriesLabel, lead.seriesId)} · {bookPosition(lead)}</p>}
            {tags.length > 0 && <ul className="tag-list" aria-label="Genre and mood">{tags.map((tag) => <li key={tag}>{tag}</li>)}</ul>}
            {lead.blurb && <p className="spotlight-blurb">{lead.blurb}</p>}
            <p className="spotlight-facts"><span>{chapterCount(lead.chapterCount)}</span><span>{readingDuration(lead.readingMinutes)} read</span><span>{lead.status}</span></p>
            <div className="button-row">
              <Link href={readHref} prefetch={false} className="btn btn-primary">Start reading</Link>
              <Link href={bookHref} prefetch={false} className="btn btn-secondary">About this book</Link>
              <BookmarkButton slug={lead.slug} title={lead.title} variant="button" />
            </div>
          </div>
        </div>
        {also.length > 0 && (
          <aside className="spotlight-also" aria-labelledby="spotlight-also-title">
            <h3 id="spotlight-also-title" className="eyebrow">Also featured today</h3>
            <ul>
              {also.map((novel) => (
                <li key={novel.slug} className="spotlight-mini">
                  <div className="spotlight-mini-cover"><ResponsiveImage src={coverImageUrl(novel)} alt="" sizes="88px" width={320} height={480} /></div>
                  <div>
                    <p className="spotlight-mini-genre">{primaryGenre(novel.genre)}</p>
                    <h4><Link href={`/novel/${novel.slug}/`} prefetch={false}>{novel.title}</Link></h4>
                    {novel.blurb && <p className="spotlight-mini-blurb">{novel.blurb}</p>}
                    <p className="spotlight-mini-stats">{chapterCount(novel.chapterCount)} · {readingDuration(novel.readingMinutes)}</p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="spotlight-note">New picks every day.</p>
          </aside>
        )}
      </div>
    </section>
  );
}
