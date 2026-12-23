# Portfolio

The published homepage and case studies, built with Astro. `npm run assemble` combines them with the novel library and reader from [`web/`](../web/README.md).

## Build and preview

Use Node.js 24. From the repository root:

```powershell
npm --prefix web ci
npm --prefix showcase ci
npm --prefix web run build
npm --prefix showcase run build
npm --prefix showcase run assemble
npm --prefix showcase run preview:facets
```

Open **http://127.0.0.1:4176**. `npm --prefix showcase run dev` serves the portfolio alone, without the library or its covers.

## How the page works

The page is one dark room with a lamp. Each section sets `data-scene`, and `global.css` gives every scene a lamp colour; `stage.ts` applies the scene in the middle of the window.

| Section | What it does |
| --- | --- |
| Opening | A chip, a camera and a book. Each lifts apart on hover and leads to its own section. |
| Engineering at AMD | The chip travels down from the opening and comes apart, one layer per note. |
| ICM Buddy | A long exposure of a small night city, drawn live. Zoom, focus or both. |
| Ridgefront | Three short battles on the game’s own engine: train soldiers, attack, or fight as one of them. |
| AI Rover Challenge | Place crates, run the mission, and watch which rule fires. |
| Train a Tiny AI | Draw a shape. It has never seen a star until the visitor teaches it one. |
| Crosswinds in Sapa | The game’s opening, with its own words and paintings: one question, three answers, and the fog lifting. |
| Fiction | The covers, and the first line of three novels read from their Markdown at build time. |

Projects are listed in `src/data/content.ts`. Adding one there creates its `/work/<slug>/` page; the homepage lays the five selected ones out by hand in `src/pages/index.astro`. Addresses of projects that left the selection redirect to `/#work` through `astro.config.mjs`, and `stage.ts` maps the old `#project/…` and `#stage-…` links.

`Assembly.astro` draws the three objects from one WebP sheet each. `--open` (0 to 1) separates the parts. The offsets in `assembly.css` were measured on the artwork, so re-measure them if a sheet changes.

The Ridgefront battles run `public/showcase-assets/ridgefront/engine.js`, the game’s real simulation and renderer packed into one file. It loads only when a visitor starts a battle. The three battles are defined in `src/scripts/ridgefront-battles.ts`, in the game’s own level format. To update them after the game changes, clone it and run `npm run media:ridgefront -- <path to the clone>`, then the tests.

### Staying light

Only what a visitor is looking at may do any work. `test:site` has a group named "Quiet page" that fails when this slips:

- At rest no section draws frames or runs an endless animation. Demos draw once, or stop when they are paused or off screen.
- The Ridgefront engine and battlefields, and the Crosswinds scene, are fetched when somebody reaches for them. A battle stops off screen and after three minutes without input.
- The first screen stays under 1,000 KB and a scroll through the whole page under 2,900 KB. Large pictures have an AVIF version, with WebP for older browsers.
- Each room light is painted once and the next one fades in over it. Animating the gradient itself repaints the whole window on every frame.

Pinning needs a window of at least 1024 × 640 and motion switched on. The button in the header pauses all motion and is remembered; reduced motion starts paused. Without JavaScript every text, link and image is still there.

## Verification

With the preview running on 4176:

```powershell
cd showcase
$env:SITE_URL = "http://127.0.0.1:4176"
npm run test:site
npm run test:novels
npm run test:reader
```

`test:site` covers the selection, the fit of the camera parts, all demos, case studies, whether every Ridgefront battle can be won, what loads and runs without being asked, old addresses, motion preference, no JavaScript, six screen sizes, accessibility and the reader. `QA_GROUPS=rover,motion` runs only matching groups and `QA_WORKERS` sets how many run at once. Reports and screenshots go to the ignored `qa/artifacts/`.

## Assets

See [ASSETS.md](ASSETS.md). `node scripts/social-card.mjs` and `node scripts/capture-library-preview.mjs` refresh the link previews from the running site.
