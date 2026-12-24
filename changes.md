# Changes

## Set Point joins the visual novels — December 2026

Set Point, a visual novel about twelve weeks in Seoul in 2058, is the third game on the shelf. Its cover is the game's own title painting. Three panels left a gap in a grid of two, so an odd one out now goes first and takes the full width, which suits the newest game anyway.

## Visual novels in the library — December 2026

Crosswinds in Sapa and Return to Me now stand beside the novels. They are stories, so they belong in the library, but they are played rather than read. They have a shelf of their own and are in the catalogue, each with a label, a framed cover without a book's spine, and a play time in place of a word count. A format filter shows either kind. Both have a new cover, painted from the game's own art.

## Ridgefront, and the new Crosswinds — December 2026

**Ridgefront.** The game joins as the second project. A picture of a battle says little about commanding one, so the panel runs the game's own engine: three short battlefields, four kinds of soldier, and the switch from general to single soldier that sets the game apart. The battles were tuned by letting the computer play them, so that attacking wins whichever soldiers a visitor picks. The engine waits until someone presses the button; the page itself gains only pictures.

**Crosswinds in Sapa.** The visual novel was rebuilt with new art, a new story and a new opening, so its section was too. It shows the title picture and the cast, then plays the first scene in the game's own words, with its choice and the fog lifting afterwards. The case study describes the current game.

**Performance.** A fifth project should not make the page slower. The opening objects are half their former size, unselected battlefields and the story's paintings wait until they are wanted, and nothing animates off screen. Changing the room's light used to repaint the whole window for a second; the lights now cross-fade. The tests guard all of it.

## One room, four projects — December 2026

**Why.** The homepage listed twelve projects, most of them twice, and showed the novels three times. Six stories sat in a sideways rail that clipped its text, each panel had its own colours, and details opened in pop-ups. It was 18,000 pixels tall on a desktop.

**Selection.** ICM Buddy, AI Rover Challenge, Train a Tiny AI and Crosswinds in Sapa stay. Each does something a visitor can try in the page. The novels are their own chapter, and their library keeps a case study. Classility, Potionality, Chip Challenge, silicon·self, Age of War, Nizam and Tetris left the showcase; the projects themselves are untouched, and their old addresses lead to the selection.

**Experience.** The portfolio took on the library’s palette, header and buttons, and one lamp changes colour from section to section. The chip, camera and book open the page, act as its navigation and return in their own sections. Screenshots and recordings gave way to working demos: a long exposure drawn live, a rover that names the rule it follows, a classifier that learns a star, the first choice of the story and the first line of three novels.

**Camera.** Closed, the lens hung low and to the right of its mount and left the ring bare. The parts are now placed from measurements of the artwork: the barrel sits on the ring, leans with the body, and the glass fills its opening. A browser check guards the fit.

**Library.** “Portfolio” used to open an empty “Opening the library…” page, because Next.js looked for the homepage inside its own build. It is now an ordinary link, visible on every screen size. Titles no longer lose their descenders.

**Retired code.** The project rail, dialogs, scroll chapters, study player and their styles are gone, and so is the script that captured them. The notes below describe those earlier revisions.

# Rough edges. Precise work.

This revision translates Aleem's brief — a rough exterior with a polished interior — into a shared visual language for his portfolio and novel collection. The purpose of the motion is to reveal the person and the work, while keeping the work itself easy to explore.

## Starting point

- Fetched `origin` before implementation and based `revamp/aleem-facets` on the latest remote `main`, `568d7c3d`.
- Integrated the previously approved Literary Gallery and Novel Wizard branch, `9a26328b`, which was not yet included in `main`. The newer homepage and the newer reader are both retained in the branch history.
- Kept Astro, the static Next.js novel export, the Markdown source, the project popouts and the existing authoring workflow.

## Why these design choices

### One object with several sides

The portfolio opens with a fractured carbon specimen and a carefully finished interior. Rough shell faces, polished facets and fine copper pathways make the contrast physical. Scrolling opens the form into an engineered system, then into books. This connects Aleem's engineering, independent projects and fiction through one transformation.

The specimen's asymmetry expresses the rough exterior in the brief. Its torn shell exposes a precisely finished interior. The small copper A and the real book covers give the form a specific owner.

### Motion with a destination

Camera travel, separation of the shell and the appearance of the inner layers follow native scrolling. The pieces settle when input stops. Pointer movement adds a small change in perspective to the scene.

The previous film layer's recording indicator, invented timecode and introductory wait were removed. They suggested a film production interface, and delayed the useful opening. The existing chapter sequence, entry reveals, real demonstrations and project details still provide the cinematic rhythm.

### A collection to enter

The novel landing page uses real cover textures on volumetric books, with page blocks, spines and depth. A spatial archive replaces the earlier shallow cover-plane arrangement. The camera and books respond to scrolling. The collection then releases into curated shelves and the complete searchable catalogue.

The covers are the author's existing artwork. Featured HTML links and the complete catalogue provide direct access to the books alongside the 3D scene.

### A restrained material palette

Carbon `#080A10`, warm silver `#EEECE6`, muted silver, ice blue `#B9DBEA` and a small copper accent `#C89C78` carry across both entrances. Copper highlights suggest exposed seams and circuits. Project marks and book covers carry their individual colours.

IBM Plex Sans carries the portfolio and interface text. Literata serves as the literary display and reading face. The portfolio's large plain headline gives the scene room to carry the spectacle. The reader uses quieter typography for comfortable reading.

## Generated assets and provenance

Higgsfield 3D Jutsu supplied the editable scene construction, rendering and visual inspection workflow.

- [Editable Higgsfield scene](https://higgsfield.ai/3d-jutsu/a80f0d8c-46ed-46de-b334-742fe93c8587), verified revision 2.
- `assets/motion/aleem-specimen.glb` contains the compact specimen with individually pivoted shell fragments, a polished core and surface-following copper detail.
- `assets/motion/aleem-specimen-poster.webp` provides an inspected, optimized render of the authored scene.
- `assets/motion/provenance.json` records the source revision, generation operations, geometry contract, file hashes and verification notes.
- `tools/motion/build_aleem_specimen.py` supplies the reproducible scene construction source.

Paid image/video generation submissions total zero. Browser-rendered posters and motion captures derive from the implemented scenes and the existing authorized cover artwork.

## Implementation decisions

- The portfolio retains React Three Fiber's demand-rendered canvas and its existing chapter, motion and dialog events.
- The novel archive uses a separately loaded vanilla Three.js renderer. This avoids sharing a React Three Fiber island between the independently built React applications.
- Heavy scene code and textures load after capability and motion checks. Scene drawing pauses offscreen, when the document is hidden, and when motion is disabled.
- Real HTML content and static artwork support disabled JavaScript, unavailable WebGL, reduced motion and reduced data. Mobile uses a shorter composition and fewer scene objects.
- Existing reader settings, paragraph-relative resume, literal epilogue filenames, catalogue filters, shared URLs and the authoring workflow remain intact.
- Next.js was updated from the inherited 14.2.35 to 15.5.29 after the dependency check found critical framework advisories. The static page route parameters were adapted to the asynchronous API. React 18 remains compatible with this release's declared peer dependencies.
- The deployment workflow continues to publish only `main`. This feature branch produces a comparison artifact for review.

## Review evidence

Verification ran on 15 November 2026 against the assembled production preview on port 4176.

| Check | Result |
| --- | --- |
| Astro production build and template/types | Passed with 21 files checked and 7 routes generated |
| Next.js production export | All 875 pages exported |
| Original content audit | 889 checks passed across all 50 books and 820 chapter/end routes |
| Portfolio interactions, project dialogs, history, accessibility and fallbacks | 412 checks passed across 17 groups |
| Archive motion, pause/resume, resize, idle/hidden suspension and fallbacks | 46 checks passed |
| Library, book pages, reader, filters, themes, storage and responsive behavior | 102 checks passed |
| Deep paragraph-resume and reader-history regressions | 9 groups passed |
| Supplied MP4 and WebM motion studies | Both decoded completely |
| Production screenshots | 21 captures, no browser page errors |

The tested pages and project dialogs had no automated WCAG A/AA violations. Review included 320px and 390px layouts, reduced motion, disabled JavaScript, unavailable WebGL, reduced data, keyboard focus, modal dismissal and background suspension. A real mid-sequence resume failure and a transient text-contrast problem were corrected and rechecked.

Cold-cache local Chromium measurements used a 390×844 viewport, 4× CPU slowdown, 1.6 Mbps download and 80ms latency.

| Page | LCP | CLS |
| --- | --- | --- |
| Novel library | 1.28s | 0.0178 |
| Chapter reader | 0.668s | 0.0222 |

These local lab measurements describe the tested browser profile. The WebGL code is a large, separately loaded enhancement with gated requests and drawing that stops at rest. The 21st CLI was unavailable in the sandbox's package cache, which prevented its automated review. Verification used source review, production screenshots, browser regressions and axe.

The critical framework advisory is resolved. The package audit still reports noncritical transitive CSS/YAML/tooling advisories for follow-up. Deployment uses a static export.

The production captures and viewport manifest are available in the screenshot gallery. The feature branch is ready for pull-request review. [View all twenty-one screenshots](docs/screenshots/aleem-facets/README.md).

## Independent Work follow-up

The library project was still presenting a capture from the older interface. Its shared evidence image is now `novels-archive.webp`, captured directly from the current production library at 1280×800. A new asset URL refreshes cached previews. The homepage, project dialog and compatibility case study all use it.

The library demonstration now combines that interface with three physical volumes using the actual featured covers. Each has front, rear, spine and paper surfaces. Each cover is an ordinary reading link with its title below. Flow-based sizing reserves room for the books and captions on narrow screens. Outward-facing rear covers prevent the dark back surfaces from obscuring front artwork.

All six featured demonstrations now use physical depth. Shallow extruded display surfaces carry the existing videos and screenshots, while the library uses books in front of its interface. Native chapter events drive yaw and depth as projects pass through the viewport. Fine-pointer input adds bounded perspective to the active project. The library volumes also separate and turn with project travel. Story copy stays on a steady reading plane.

This chapter uses CSS 3D and input-only updates. It adds zero animation loops, scroll listeners, WebGL canvases or paid generation jobs. Modal opening freezes the current display and book transforms. Reduced motion, paused motion and reduced data use static display planes. Existing video controls, project jumps and reading links remain directly usable.

The follow-up passed all 329 portfolio browser checks across 15 groups with zero page errors or automated accessibility violations. These cover the six surfaces, three book links, current shared image, scroll and pointer matrices, exact modal freeze, pause/resume and reduced-motion/data fallbacks. Desktop and 320px/390px screenshots were reviewed. The local 21st review ran successfully and reported informational material-colour findings. Its catalog search requires authentication, so this implementation reuses the existing project primitives.

## Crosswinds in Sapa follow-up

The user selected an update to Crosswinds' portfolio presentation. Its stage now uses the original prologue artwork behind an offset carbon story panel. Literata, warm silver, copper edges and restrained perspective connect the narrative project to the novel collection and the rest of Independent Work.

The panel contains the verified Memory Load excerpt and its single opening choice. These give visitors a readable sample of the story. An explicit Play the story link opens the existing playable experience. The homepage, popout and standalone case study share one component and the same source artwork.

The source artwork and passage were verified at `SeaBoiii/visual_novel` commit `c150995bd455c3218efe225c4f5a7328c6e912de`. The 1.7 MB original image was encoded as a 135 KB WebP for this presentation. CSS supplies the layered scenery and uses the existing project rail's scroll and pointer values. It settles with input and freezes behind dialogs. The asset record includes the original hash and pinned source links. [Source and provenance](showcase/ASSETS.md).

All 345 portfolio browser checks passed across 16 groups, with zero page errors or automated accessibility violations. Crosswinds-specific checks cover the authentic passage and choice, launch link, scroll/pointer transforms, keyboard focus, modal freeze, shared case study and 320px/390px layouts. Desktop screenshots include the 1024×768 pinned layout. The local 21st review reported informational colour findings for the authored materials.

## Remaining featured project presentations

The user requested the same visual treatment for ICM Buddy, Train a Tiny AI, AI Rover Challenge and Classility. Each now connects its subject to the portfolio's carbon, warm silver and copper materials.

- ICM Buddy pairs its actual mechanism footage with an original focus-and-zoom photograph. The physical print shows the photographic result of the engineering work.
- Train a Tiny AI uses four groups of coloured example tiles converging on a classifier and output node. These explain the visitor-trained Color Mixer recording alongside it.
- AI Rover Challenge uses a dimensional virtual rover, wheels, sensor arcs and a ground grid beside its actual simulation recording. The accompanying HTML describes the control loop.
- Classility pairs its real quiz walkthrough with the original Paladin illustration on a physical card. The card provides a direct link to the verified archetype page.

The ICM photograph and Classility artwork were verified against their source commits and optimized for this presentation. Their hashes and pinned source links are in the asset record. [Asset provenance](showcase/ASSETS.md).

The shared ProjectPreview renderer selects the same subject presentation for the homepage, popout and standalone case study. It reuses the existing video component, motion preference, native chapter values and modal suspension. CSS geometry supplies the Tiny AI and rover illustrations with input-only updates. The four working recordings retain their native controls, source formats and playback management.

Browser hit testing found two initial video planes behind transparent ancestor hit planes. Positive depth puts the complete interactive surface in front, while preserving the dimensional composition. Tests then verified control access on desktop and phones alongside exact modal freeze and background video suspension. The local 21st review completed with informational material-colour findings.

All 412 portfolio checks passed across 17 groups with zero browser errors and automated accessibility violations. The four shared popouts passed accessibility checks. Control-strip hit tests passed at desktop, 320px and 390px widths. Visual review also covered 1024×768 layouts. The review gallery includes desktop and phone captures for all six featured projects. Video captures use fixed positions within the original supplied recordings.

## Novel library redesign

The user asked for a professional novel website that stays easy to use, with the newest novels first and different featured novels and series every day. The 3D archive landing scene, its scroll pinning and its motion toggle were replaced by a conventional reading-platform layout.

- **Today's spotlight.** Three novels are featured for the reader's calendar day: one large feature with cover, tags, synopsis and a direct **Start reading** link, and two companion picks. The page backdrop takes its colour from the featured cover.
- **Series of the day.** One series is selected each day and shown in reading order, with its size and estimated reading time. Every other series is one tab away.
- **Newest first.** New releases lead the page, and the complete catalogue defaults to newest first. Novel Wizard appends each new book to `novel/index.html`, so that order is the publication order. Folders not yet listed there are treated as the newest. File timestamps change on checkout and are not used. The three newest books carry a **New** label.
- **Simpler discovery.** Nine broad genre chips replace the long list of exact genre tags. Mood, series and reading length are the remaining filters, and status appears only when a book is ongoing. Filters live in the address, so results can be refreshed and shared, and older shared links still work.
- **Book pages.** Each book has a cover-tinted introduction, clear facts, a synopsis and tags, a contents list with progress, and **More like this** recommendations based on shared genre and mood tags.
- **Shared header and footer.** The header has search and direct links to new releases, series and the catalogue. A warm gold accent (deep amber in light mode) replaces the cool periwinkle, and metadata text is larger throughout.

### How the daily rotation works

GitHub Pages serves a single static export, so the browser decides the day. `web/src/lib/daily.ts` holds a seeded, input-order-independent shuffle that runs identically at build time and in the browser. Picks for consecutive days never overlap, and each novel leads the spotlight once in every cycle. The build pre-renders its own day's picks so the page is complete without JavaScript. A small script sets the reader's day on `<html>` before first paint. If it differs from the build day, CSS hides only the pre-rendered picks until the browser renders today's selection. This avoids a flash of yesterday's books. A three-second CSS fallback reveals them if scripts fail. Tabs left open past midnight update on return.

### Review evidence

The novels suite passed 117 checks, including new checks for newest-first order, oldest-first sort, genre chips, length filters, legacy filter links, header search and the daily rotation on two consecutive simulated days. The reader-state suite passed nine checks and the content audit passed 996, including the rotation invariants. The combined site's 20 novel and reader checks also passed. Library and book pages had no automated accessibility violations in light or dark themes. The cold-cache mobile library measured LCP 1.0s and CLS 0.004, compared with 1.17s and 0.013 before. These are local lab measurements.
