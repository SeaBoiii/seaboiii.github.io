import type { VisualNovel } from "@/types/novel";
import { coverImageUrl } from "@/lib/images";
import { primaryGenre, shortDuration } from "@/lib/genres";
import BookmarkButton from "./BookmarkButton";
import PlayIcon from "./PlayIcon";
import ResponsiveImage from "./ResponsiveImage";

/** Compact single-row strip for playable visual novels, keeping them distinct without dominating the page. */
export default function VisualNovelShelf({ visualNovels }: { visualNovels: VisualNovel[] }) {
  return (
    <section id="visual-novels" className="library-section library-visuals" aria-labelledby="visual-novels-heading">
      <div className="section-head">
        <div>
          <p className="eyebrow">Stories you play</p>
          <h2 id="visual-novels-heading" className="section-title">Visual novels</h2>
        </div>
        <p className="section-note">Illustrated choice-driven games that open directly in your browser.</p>
      </div>
      <ul className="visual-shelf">
        {visualNovels.map((item) => (
          <li key={item.slug} className="visual-panel">
            <a href={item.url} className="visual-cover" tabIndex={-1} aria-hidden="true">
              <ResponsiveImage src={coverImageUrl(item)} alt="" sizes="(max-width: 767px) 84px, 96px" />
            </a>
            <div className="visual-copy">
              <h3><a href={item.url}>{item.title}</a></h3>
              <p className="visual-genre">{primaryGenre(item.genre)}</p>
              <p className="visual-blurb">{item.blurb}</p>
              <div className="visual-footer">
                <p className="visual-facts">
                  {[...item.highlights, shortDuration(item.readingMinutes, "play")].map((fact) => (
                    <span key={fact}>{fact}</span>
                  ))}
                </p>
                <a href={item.url} className="visual-play-link" aria-label={`Play ${item.title}`}>
                  <PlayIcon />
                  <span>Play</span>
                  <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>
            <BookmarkButton slug={item.slug} title={item.title} variant="icon" className="visual-bookmark" />
          </li>
        ))}
      </ul>
    </section>
  );
}
