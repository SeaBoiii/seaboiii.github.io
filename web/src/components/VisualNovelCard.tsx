import type { VisualNovel } from "@/types/novel";
import { coverImageUrl } from "@/lib/images";
import { primaryGenre, shortDuration } from "@/lib/genres";
import BookmarkButton from "./BookmarkButton";
import PlayIcon from "./PlayIcon";
import ResponsiveImage from "./ResponsiveImage";
import "@/styles/cards.css";

/** A catalogue card that opens the game. Its site is built separately, so the link is a full page load. */
export default function VisualNovelCard({
  visualNovel,
  showBlurb = false,
}: {
  visualNovel: VisualNovel;
  showBlurb?: boolean;
}) {
  return (
    <article className="book-card book-card-full book-card-visual">
      <div className="book-card-cover">
        <ResponsiveImage src={coverImageUrl(visualNovel)} alt="" sizes="(max-width: 480px) 44vw, (max-width: 767px) 30vw, (max-width: 1180px) 22vw, 200px" />
        <span className="badge badge-visual"><PlayIcon />Visual novel</span>
      </div>
      <div className="book-card-body">
        <h3 className="book-card-title"><a href={visualNovel.url}>{visualNovel.title}</a></h3>
        <p className="book-card-genre">{primaryGenre(visualNovel.genre)}</p>
        {showBlurb && <p className="book-card-blurb">{visualNovel.blurb}</p>}
        <p className="book-card-stats">{[...visualNovel.highlights, shortDuration(visualNovel.readingMinutes, "play")].map((fact) => <span key={fact}>{fact}</span>)}</p>
        <p className="book-card-series">Plays in your browser</p>
      </div>
      <BookmarkButton slug={visualNovel.slug} title={visualNovel.title} variant="icon" className="book-card-bookmark" />
    </article>
  );
}
