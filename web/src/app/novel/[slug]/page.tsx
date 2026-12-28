import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import Header from "@/components/Header";
import SiteFooter from "@/components/SiteFooter";
import ContinueReadingButton from "@/components/ContinueReadingButton";
import ChapterDirectory from "@/components/ChapterDirectory";
import CoverImage from "@/components/CoverImage";
import Gallery from "@/components/Gallery";
import NovelCard from "@/components/NovelCard";
import ResponsiveImage from "@/components/ResponsiveImage";
import { getAllNovels, getNovel, getNovelReadingSequence, getSimilarNovels, toSummary } from "@/lib/novels";
import { coverImageUrl, responsiveImageSources } from "@/lib/images";
import { getChapterList } from "@/lib/chapters";
import { primaryGenre, readingDuration, sentenceCase } from "@/lib/genres";
import { bookPosition, seriesName } from "@/lib/series";
import type { Novel } from "@/types/novel";
import "@/styles/books.css";

export function generateStaticParams() {
  return getAllNovels().map((novel) => ({ slug: novel.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const route = await params;
  const novel = getNovel(route.slug);
  if (!novel) return { title: "Not found" };
  return {
    title: `${novel.title} · Aleem's Novels`,
    description: novel.blurb,
    openGraph: { title: novel.title, description: novel.blurb, images: [coverImageUrl(novel)] },
  };
}

function atmosphere(novel: Novel): string {
  const world = `${novel.genre?.join(" ")} ${novel.setting?.join(" ")}`;
  if (/fantasy|magic|myth|kingdom|crown/i.test(world)) return "184 143 89";
  if (/sci.?fi|cyber|speculative|dystopia|virtual/i.test(world)) return "121 153 170";
  if (/romance|love|heart/i.test(world)) return "164 127 143";
  return "143 147 184";
}

export default async function NovelDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const route = await params;
  const novel = getNovel(route.slug);
  if (!novel) notFound();
  const chapters = getChapterList(novel.slug);
  const first = chapters[0];
  const mainCount = chapters.filter((chapter) => !chapter.isEpilogue).length;
  const epilogueCount = chapters.length - mainCount;
  const branches = chapters.filter((chapter) => chapter.epilogueType === "branching");
  const sequence = getNovelReadingSequence(novel);
  const similar = getSimilarNovels(novel, 5).map(toSummary);
  const series = novel.seriesId ? seriesName(novel.seriesLabel, novel.seriesId) : undefined;
  const complete = /^complete$/i.test(novel.status.trim());
  const tags = [...new Set([...(novel.genre ?? []), ...(novel.tone ?? [])].map(sentenceCase))];

  return (
    <>
      <Header />
      <main id="main" className="book-page" style={{ "--book-atmosphere": atmosphere(novel) } as CSSProperties}>
        <section className="book-hero" aria-labelledby="book-title">
          <div className="book-hero-backdrop" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={responsiveImageSources(coverImageUrl(novel)).src} alt="" decoding="async" />
          </div>
          <div className="book-hero-inner">
            <nav aria-label="Breadcrumb" className="breadcrumb">
              <ol><li><Link href="/novel/">Library</Link></li><li><span aria-current="page">{novel.title}</span></li></ol>
            </nav>
            <div className="book-introduction">
              <div className="book-cover-stage">
                <div className="book-cover-object">
                  <CoverImage src={coverImageUrl(novel)} alt={`${novel.title} cover`} priority sizes="(max-width: 760px) 56vw, (max-width: 1024px) 34vw, 360px" />
                </div>
              </div>
              <div className="book-introduction-copy">
                <div className="book-badges">
                  {novel.isNew && <span className="badge badge-new">New</span>}
                  <span className={`badge ${complete ? "badge-complete" : "badge-ongoing"}`}>{complete ? "Complete" : novel.status}</span>
                  <span className="book-genre">{primaryGenre(novel.genre)}</span>
                </div>
                {series && <p className="book-series-label"><a href="#reading-order">{series} · {bookPosition(novel)}</a></p>}
                {novel.seriesId === "three-steps-away" && <a className="text-link" href="/novel/three-steps-away/relationships/">Character atlas (series spoilers) <span aria-hidden="true">↗</span></a>}
                <h1 id="book-title" className="book-title">{novel.title}</h1>
                <p className="book-byline">A novel by Aleem Siddique</p>
                <dl className="book-facts">
                  <div><dt>{mainCount === 1 ? "Chapter" : "Chapters"}</dt><dd>{mainCount}{epilogueCount ? <small> + {epilogueCount} {epilogueCount === 1 ? "epilogue" : "epilogues"}</small> : null}</dd></div>
                  <div><dt>Reading time</dt><dd>{readingDuration(novel.readingMinutes)}</dd></div>
                  <div><dt>Words</dt><dd>{novel.wordCount.toLocaleString("en")}</dd></div>
                </dl>
                <div className="button-row book-actions">
                  {first && <Link href={`/novel/${novel.slug}/${first.slug}/`} prefetch={false} className="btn btn-primary">Start reading</Link>}
                  <ContinueReadingButton novelSlug={novel.slug} />
                  <a href="#chapters" className="text-link">Browse chapters <span aria-hidden="true">↓</span></a>
                </div>
                {novel.blurb && <div className="book-synopsis"><h2>Synopsis</h2><p>{novel.blurb}</p></div>}
                {branches.length > 1 && <p className="book-ending-note"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M10 18V11M10 11 4 5m6 6 6-6M1 5h3V2m12 0v3h3" /></svg> Two paths through the ending. Choose yours after the final chapter.</p>}
                {tags.length > 0 && <ul className="tag-list book-tags" aria-label="Genre and mood">{tags.map((tag) => <li key={tag}>{tag}</li>)}</ul>}
              </div>
            </div>
          </div>
        </section>

        <div className="book-body">
          {!!novel.setting?.length && (
            <section className="book-world" aria-label="Where the story unfolds">
              <h2>Where it unfolds</h2>
              <p>{novel.setting.join(" · ")}</p>
            </section>
          )}

          <ChapterDirectory novelSlug={novel.slug} chapters={chapters} />

          {!!novel.gallery?.length && <Gallery items={novel.gallery} novelTitle={novel.title} />}

          {sequence.length > 1 && (
            <section className="book-reading-order" id="reading-order" aria-labelledby="reading-order-title">
              <div className="book-section-heading">
                <div><p className="eyebrow">Stories that belong together</p><h2 className="section-title" id="reading-order-title">{series || "The story continues"}</h2></div>
                <p>{sequence.some((book) => book.readingOrder !== undefined) ? "Suggested reading order. Companion stories can be explored alongside the main sequence." : "Begin with the original, then continue into its sequel."}</p>
              </div>
              <ol className="book-sequence-list">
                {sequence.map((book, index) => (
                  <li key={book.slug}>
                    <Link href={`/novel/${book.slug}/`} prefetch={false} aria-current={book.slug === novel.slug ? "page" : undefined} className="book-sequence-link">
                      <div className="book-sequence-cover"><ResponsiveImage src={coverImageUrl(book)} alt="" width={320} height={480} sizes="(max-width: 640px) 36vw, 180px" /></div>
                      <div className="book-sequence-copy"><span>{book.readingOrder ? `Book ${book.readingOrder}` : book.seriesId ? bookPosition(book) : `Book ${index + 1}`}{book.slug === novel.slug ? " · You’re here" : ""}</span><h3>{book.title}</h3></div>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {similar.length > 0 && (
            <section className="book-similar" aria-labelledby="similar-title">
              <div className="book-section-heading">
                <div><p className="eyebrow">Similar genre and mood</p><h2 className="section-title" id="similar-title">More like this</h2></div>
                <Link href="/novel/#collection" className="text-link">Browse all novels <span aria-hidden="true">→</span></Link>
              </div>
              <ol className="book-similar-list">
                {similar.map((book) => <li key={book.slug}><NovelCard novel={book} variant="compact" sizes="(max-width: 767px) 40vw, 200px" /></li>)}
              </ol>
            </section>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

export const dynamicParams = false;
