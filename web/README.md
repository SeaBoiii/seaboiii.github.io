# Literary gallery and reader

The library home features three novels and one series each day, lists the newest novels first and runs in the combined site on **4176**. It retains the complete library, reader and authoring workflow described below. Next.js is **15.5.29**, with asynchronous static-route parameters. See [changes.md](../changes.md#novel-library-redesign).

The novels redesign is on `revamp/novels-library`, based on the cinematic portfolio at `172b868d`. Next.js statically exports the existing Markdown books and chapters. Astro supplies the portfolio homepage; the combined output retains the existing standalone pages.

## Build and preview

Use Node.js 24. From this worktree’s root:

```powershell
npm --prefix web ci
npm --prefix showcase ci
npm --prefix web run build
npm --prefix showcase run build
npm --prefix showcase run assemble
npm --prefix showcase run preview:novels
```

Open **http://127.0.0.1:4175/novel/** for the redesigned library, book pages and reader. The same preview includes the cinematic portfolio at its root. Existing comparison previews stay on 4173 (light), 4174 (cinematic portfolio and earlier reader), and 4180 (original homepage).

The independent worktree is `C:/Users/seabo/Documents/GitHub/seaboiii.github.io-novels`. Build outputs and QA artifacts are ignored. This branch creates a comparison artifact in CI; only `main` publishes to GitHub Pages.

## Design and content

The library home opens with **Today's spotlight**: one featured novel and two companion picks. **New releases**, **Visual novels**, **Series of the day** and the complete catalogue follow. The catalogue has search, nine broad genre chips, and format, mood, series and length filters. Filters are kept in the address. Each book page keeps its full synopsis, contents, relationships and illustration gallery, and recommends similar books. Reading time is an estimate calculated at 220 words per minute.

### Visual novels

Crosswinds in Sapa, Return to Me and Set Point are games with their own repositories and sites. `novel/visual-novels.json` describes them; there is no folder, chapter or book page for them here. They have a shelf on the library home and sit in the catalogue among the novels, where a **Visual novel** label, a framed cover without a spine and a play time tell them apart. Their links open the game.

- `releasedAfter` names the novel published just before the game's current version. It decides where the game sits when the catalogue is sorted by date.
- `playMinutes` is one playthrough, and feeds the length filter and sort.
- `highlights` are the facts beside the play time. Say there if a game is for adults.
- When there's an odd number, the newest game's panel is as wide as the shelf.
- Covers follow the novels' naming: `images/<slug>-cover.png` and its 320, 640 and 960 variants.
- Counts of novels, the daily spotlight and new releases cover text novels only.

### Ordering and daily picks

Novels are listed newest first. Novel Wizard appends each new book to `novel/index.html`, so the order of that file is the publication order. Folders not yet listed there count as the newest. The three newest books are labelled **New**.

`src/lib/daily.ts` chooses the featured novels and series from the reader's local calendar day, using a seeded shuffle that gives the same result at build time and in every browser. Consecutive days never share a pick. The static build pre-renders its own day's picks for readers without JavaScript. Before first paint, `ThemeBootScript` records the reader's day on `<html>`. If it differs from the build day, CSS hides the pre-rendered picks until the browser renders today's. No daily rebuild is needed.

The reader uses native selectable HTML prose. Night, dim, paper and sepia themes, font size, line spacing and width are independent reading preferences. Literata and IBM Plex Sans are self-hosted. The six older font options remain available and their font files download only when used.

Source content stays in `novel/<slug>/index.md` and chapter Markdown files. Case-sensitive chapter URLs, actual A/B endings, sequential epilogues and the authoring tools are preserved.

## Saved reading

Progress is stored locally on the reader’s device. Existing `bookmark:<slug>` and `reader-prefs` records are validated and migrated in place. Bookmarks include paragraph-relative position. `reading-state:<slug>` stores chapter progress and completion; session positions track individual browser history entries. Storage errors leave reading usable.

Contents, settings and image previews use native modal dialogs with Escape dismissal, contained focus, background scroll locking and opener focus restoration. The default page and prose remain available without JavaScript. Reduced motion disables cover movement.

## Verification

With the combined preview running:

```powershell
npm --prefix showcase run test:novels
npm --prefix showcase run test:reader
npm --prefix web run test:content
$env:SITE_URL = 'http://127.0.0.1:4175'
npm --prefix showcase run test:site
```

The novel suite checks exported content routes, discovery, book contents, ending navigation, saved progress, preference changes, keyboard and dialog behaviour, accessibility, 320px layouts and fallbacks. Reports and screenshots are written to `web/qa/artifacts/`. Performance numbers are local lab measurements, not field results.

Verified on 24 December 2026 after Set Point joined: both production builds, 1,075 content checks, 138 novels checks, nine reader-state groups and the combined site suite passed, with no automated accessibility violations or browser JavaScript errors.

Verified on 23 December 2026 after the visual novels joined: both production builds, 1,057 content checks, 139 novels checks, the reader-state groups and the combined site suite passed, with no automated accessibility violations or browser JavaScript errors.

Verified on 20 December 2026 after the library redesign: both production builds, 996 content checks, 117 novels checks, nine reader-state groups and the combined site's 20 novel and reader checks passed, with no automated accessibility violations or browser JavaScript errors. The cold-cache mobile library measured LCP 1.0s / CLS 0.004 under the profile below.

Earlier, on 7 October 2026: both production builds passed, along with 889 content checks, 316 combined site checks, 102 novels checks and nine reader-state regression groups. The tested pages had no automated accessibility violations or browser JavaScript errors. Cold-cache Chromium measurements at 390px, 4× CPU slowdown, 1.6Mbps and 80ms latency gave library LCP 1.17s / CLS 0.013 and reader LCP 0.63s / CLS 0.022.

Existing covers and gallery assets supply the redesign. The covers of the visual novels were made for the library; [ASSETS.md](../showcase/ASSETS.md#visual-novel-covers) has their prompts.
