import type { VisualNovel } from "@/types/novel";
import { coverImageUrl } from "@/lib/images";
import { sentenceCase, shortDuration } from "@/lib/genres";
import PlayIcon from "./PlayIcon";
import ResponsiveImage from "./ResponsiveImage";

/** The stories that are played rather than read, set apart from the books. */
export default function VisualNovelShelf({ visualNovels }: { visualNovels: VisualNovel[] }) {
  return (
    <section id="visual-novels" className="library-section" aria-labelledby="visual-novels-heading">
      <div className="section-head">
        <div><p className="eyebrow">Stories you play</p><h2 id="visual-novels-heading" className="section-title">Visual novels</h2></div>
        <p className="section-note">Illustrated stories with choices to make. Each opens as its own game, in your browser.</p>
      </div>
      <ul className="visual-shelf">
        {visualNovels.map((item) => (
          <li key={item.slug} className="visual-panel">
            <a href={item.url} className="visual-cover" tabIndex={-1} aria-hidden="true">
              <ResponsiveImage src={coverImageUrl(item)} alt="" sizes="(max-width: 600px) 34vw, 230px" />
            </a>
            <div className="visual-copy">
              <h3><a href={item.url}>{item.title}</a></h3>
              <p className="visual-genre">{(item.genre ?? []).slice(0, 2).map(sentenceCase).join(" · ")}</p>
              <p className="visual-blurb">{item.blurb}</p>
              <p className="visual-facts">{[...item.highlights, shortDuration(item.readingMinutes, "play")].map((fact) => <span key={fact}>{fact}</span>)}</p>
              <a href={item.url} className="btn btn-secondary" aria-label={`Play ${item.title}`}><PlayIcon />Play the story</a>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
