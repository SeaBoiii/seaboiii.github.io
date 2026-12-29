import Link from "next/link";
import type { NovelSummary } from "@/types/novel";
import { coverImageUrl } from "@/lib/images";
import { chapterCount, primaryGenre, shortDuration } from "@/lib/genres";
import { bookPosition, seriesName } from "@/lib/series";
import BookmarkButton from "./BookmarkButton";
import ResponsiveImage from "./ResponsiveImage";
import "@/styles/cards.css";

/** Stretched title link covers the card; the sibling BookmarkButton sits cleanly above it. */
export default function NovelCard({
  novel,
  variant = "full",
  showBlurb = false,
  sizes,
}: {
  novel: NovelSummary;
  variant?: "full" | "compact";
  showBlurb?: boolean;
  sizes?: string;
}) {
  const incomplete = !/^complete$/i.test(novel.status.trim());
  return (
    <article className={`book-card book-card-${variant}`}>
      <div className="book-card-cover">
        <ResponsiveImage src={coverImageUrl(novel)} alt="" sizes={sizes ?? "(max-width: 480px) 44vw, (max-width: 767px) 30vw, (max-width: 1180px) 22vw, 200px"} />
        {novel.isNew && <span className="badge badge-new">New</span>}
        {incomplete && <span className="badge badge-ongoing">Ongoing</span>}
      </div>
      <div className="book-card-body">
        <h3 className="book-card-title"><Link href={`/novel/${novel.slug}/`} prefetch={false}>{novel.title}</Link></h3>
        <p className="book-card-genre">{primaryGenre(novel.genre)}</p>
        {variant === "full" && showBlurb && novel.blurb && <p className="book-card-blurb">{novel.blurb}</p>}
        <p className="book-card-stats"><span>{chapterCount(novel.chapterCount)}</span><span>{shortDuration(novel.readingMinutes)}</span></p>
        {variant === "full" && novel.seriesId && <p className="book-card-series">{seriesName(novel.seriesLabel, novel.seriesId)} · {bookPosition(novel)}</p>}
      </div>
      <BookmarkButton slug={novel.slug} title={novel.title} variant="icon" className="book-card-bookmark" />
    </article>
  );
}
