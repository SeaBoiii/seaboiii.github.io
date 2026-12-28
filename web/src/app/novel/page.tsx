import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import SiteFooter from "@/components/SiteFooter";
import NovelExplorer from "@/components/NovelExplorer";
import NovelCard from "@/components/NovelCard";
import DailySpotlight from "@/components/DailySpotlight";
import SeriesShowcase from "@/components/SeriesShowcase";
import ContinueReadingShelf from "@/components/ContinueReadingShelf";
import VisualNovelShelf from "@/components/VisualNovelShelf";
import { getAllNovels, getAllSeries, toSummary } from "@/lib/novels";
import { getVisualNovels } from "@/lib/visual-novels";
import { localDayNumber, staleDailyStyle } from "@/lib/daily";
import "@/styles/library.css";

export const metadata: Metadata = {
  title: "Aleem’s Novels — Original fiction to read online",
  description: "Read original novels by Aleem Siddique, from contemporary romance to fantasy and speculative fiction, and play his visual novels. New books featured every day, all free.",
};

function compactNumber(value: number): string {
  return value >= 1_000_000 ? `${(value / 1_000_000).toFixed(1)}M` : value >= 1000 ? `${Math.round(value / 1000)}K` : String(value);
}

export default function NovelLandingPage() {
  const novels = getAllNovels().map(toSummary);
  const visualNovels = getVisualNovels();
  const catalogue = [...novels, ...visualNovels].sort((a, b) => b.releaseOrder - a.releaseOrder);
  const series = getAllSeries();
  // Pre-rendered picks for the build day; the browser swaps in the reader's own day.
  const buildDay = localDayNumber();
  const newest = novels.slice(0, 6);
  const chapters = novels.reduce((total, novel) => total + novel.chapterCount, 0);
  const words = novels.reduce((total, novel) => total + novel.wordCount, 0);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: staleDailyStyle(buildDay) }} />
      <Header />
      <main id="main" className="library">
        <h1 className="sr-only">Aleem’s Novels: the library</h1>
        <DailySpotlight novels={novels} buildDay={buildDay} />
        <ContinueReadingShelf novels={novels} />

        <section id="new" className="library-section" aria-labelledby="new-heading">
          <div className="section-head">
            <div><p className="eyebrow">Just published</p><h2 id="new-heading" className="section-title">New releases</h2></div>
            <a href="#collection" className="text-link">Browse all {catalogue.length} stories <span aria-hidden="true">→</span></a>
          </div>
          <ol className="new-row">
            {newest.map((novel) => <li key={novel.slug}><NovelCard novel={novel} variant="compact" sizes="(max-width: 767px) 40vw, (max-width: 1180px) 24vw, 200px" /></li>)}
          </ol>
        </section>

        <VisualNovelShelf visualNovels={visualNovels} />

        {series.length > 0 && <SeriesShowcase series={series} buildDay={buildDay} />}

        {series.some((item) => item.id === "three-steps-away") && (
          <section className="library-section" aria-labelledby="tsa-atlas-heading">
            <div className="section-head">
              <div>
                <p className="eyebrow">Three Steps Away</p>
                <h2 id="tsa-atlas-heading" className="section-title">Character relationship atlas</h2>
                <p>Explore the intertwined cast and crossovers across the series. Contains story spoilers.</p>
              </div>
              <a href="/novel/three-steps-away/relationships/" className="btn btn-secondary">Explore the atlas <span aria-hidden="true">↗</span></a>
            </div>
          </section>
        )}

        <section id="collection" className="library-section library-catalogue" aria-labelledby="collection-heading">
          <div className="section-head">
            <div><p className="eyebrow">The complete collection</p><h2 id="collection-heading" className="section-title">All novels</h2></div>
            <p className="section-note">Newest first. Filter by format, genre, mood, series or length.</p>
          </div>
          <NovelExplorer entries={catalogue} />
        </section>

        <section className="library-section library-about" aria-labelledby="about-heading">
          <div className="library-about-copy">
            <p className="eyebrow">About the author</p>
            <h2 id="about-heading" className="section-title">Written by Aleem Siddique</h2>
            <p>An engineer’s curiosity. A storyteller’s heart. Novels about the lives we imagine, and the things that make us human. Every story here is free, with your place saved on this device.</p>
            <a href="/" className="text-link">Visit the portfolio <span aria-hidden="true">↗</span></a>
          </div>
          <dl className="library-stats">
            <div><dt>Novels</dt><dd>{novels.length}</dd></div>
            <div><dt>Visual novels</dt><dd>{visualNovels.length}</dd></div>
            <div><dt>Chapters</dt><dd>{chapters.toLocaleString("en")}</dd></div>
            <div><dt>Words</dt><dd>{compactNumber(words)}</dd></div>
            <div><dt>Series</dt><dd>{series.length}</dd></div>
          </dl>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
