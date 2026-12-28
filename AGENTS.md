# Repository agent instructions

## Three Steps Away
The published chapters are the primary canon. This rule applies to every new or revised novel in the **Three Steps Away** series, not to unrelated novels.

- Before drafting, read the current series relationship atlas at `tools/three_steps_away_atlas.json` and the relevant published chapters. Maintain stable character IDs, past and present relationship distinctions, relative chronology, and chapter evidence. Never treat an unapproved pitch as canon.
- On completion of every manuscript, produce a continuity update: new characters, existing characters whose roles/status changed, family, friendship, professional, romantic and crossover relationships, source chapters, and unresolved threads. Draft updates remain provisional until publication is explicitly requested.
- When publishing, register the book in `tools/novel_relationships.json`; update the atlas JSON in the same PR as the manuscript, before merging. Add the book's `id` (Roman numeral), `order`, `slug`, title, color, summary, status, lead IDs, complete cast IDs, review date/note and chapterSources. Add or update nodes and links using stable IDs and chapter references; preserve all prior canon and distinguish former relationships from current ones.
- After actually reviewing the completed chapter files, run `node tools/build-three-steps-away-atlas.mjs --refresh <slug> --note "Describe the continuity review"`. For revisions, refresh every affected book after review even if no relationship changed.
- Run `npm --prefix web run atlas:check` and `npm --prefix web run build`. The build validates coverage and fingerprints and regenerates the public page. Do not bypass validation or edit the generated HTML.
- Check the public link, `/novel/three-steps-away/relationships/`, after deployment. Do not publish an unfinished or unapproved draft merely to update the chart.

The validator checks review freshness and structural consistency. It cannot infer canon from prose: the author/agent is responsible for a substantive continuity review.
