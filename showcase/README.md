# Cinematic portfolio

The published homepage source is in `src/pages/index.astro`. The opening camera, chip and novel studies use pre-rendered Blender media and share the native chapter scroll controller. Six direct case-study links follow the opening. The combined site includes the novel library and reader.

On `revamp/novels-library`, the combined output includes the redesigned literary gallery and reader. Use `npm run preview:novels` for port **4175**, and `npm run test:novels` for its browser checks. See [the novels guide](../web/README.md). The cinematic portfolio on 4174, light comparison on 4173, and original homepage on 4180 stay available.

A dark, single-page portfolio for Aleem Siddique, on `revamp/cinematic-dark`. This version starts from the light fieldbook at commit `7f497cf4`, in a separate worktree so both designs remain available.

## Build and compare

Use Node.js 24. From this worktree’s root:

```powershell
npm --prefix web ci
npm --prefix showcase ci
npm --prefix web run build
npm --prefix showcase run build
npm --prefix showcase run assemble
npm --prefix showcase run preview:site
```

Open **http://127.0.0.1:4174** for the cinematic portfolio and preserved novel reader. The light fieldbook remains at **http://127.0.0.1:4173** in the original worktree, with the original homepage at **http://127.0.0.1:4180**.

For development, run `npm --prefix showcase run dev -- --port 4326`. Astro allows one dev server per project. Root reader routes and novel cover assets are available in the assembled preview, rather than the isolated Astro server.

## Page and interactions

The homepage has five scroll chapters: the three-world 3D opening, AMD career, six featured project stories, fiction covers, and six experiment identities. All featured projects show their purpose, contribution, outcome and authentic demonstration media on the page.

Desktop scrolling extends the lens barrel, lifts the silicon die and opens the novel; highlights career details; advances a horizontal project sequence; and arranges the book covers and experiment marks. A shared controller uses native document scrolling. Pinning requires a fine pointer, motion enabled, width ≥1024px and height ≥700px. Phones, short screens and reduced motion use stacked content.

All twelve projects have transparent SVG marks. Their project details open in native modal dialogs. Share links use `/#project/<slug>`; Back closes a session, Forward reopens it, and switching projects replaces its history entry. Direct-link dismissal stays on the portfolio. Closing restores background scroll and keyboard focus. Background media and 3D stop while a dialog is open.

`src/styles/cinema.css` and `src/scripts/cinema.ts` now keep the cinematic rhythm through restrained entry movement, cover tilt, real project media and quiet interludes. Text stays at full contrast. The introductory wait, fake recording/timecode HUD, perpetual grain and film props were removed to let the sculptural scene and actual work carry the identity.

The homepage uses pre-rendered camera, chip and novel studies. Its responsive opening poster is available in HTML. Native video supplies motion on demand, and data-saving or motion-paused visits use stills. Real demo videos have controls and autoplay only when active and visible; manually paused videos stay paused. Novel reading, external demos and games use explicit read/launch links.

The existing `/work/<slug>/` pages remain accessible as compatibility fallbacks. The six case studies and dialogs use the same detail component. AMD career facts and team attribution are preserved; independent AMD-themed projects remain distinct from employment work.

## Verification

Build and assemble both applications, leave `preview:site` running, then:

```powershell
cd showcase
npx playwright install chromium
npm run test:site
node scripts/media-check.mjs
```

The browser suite covers desktop chapters, project jumps, all popouts, history, direct-link refresh, motion changes, background media suspension, keyboard/focus behavior, accessibility, responsive layouts, fallbacks, and the existing reader. Reports and screenshots are written to ignored `qa/artifacts/`. The media check fully decodes every supplied video without modifying assets.

`npm run build` includes Astro’s type and template check. `site-dist/` is excluded from type checking, since it contains the assembled reader’s generated JavaScript. Rebuild and reassemble after changes.

## Assets and publication

See [ASSETS.md](ASSETS.md) for origins, generation usage and reproduction. The dark posters and motion clip are captures of the authored 3D scene; the twelve logos are native SVGs. **No additional paid generation was made for the cinematic redesign.** The earlier generation estimate remains about US$0.83, within the SGD$28 Gemini and US$30 combined caps.

Rebuild the object studies with Blender and FFmpeg on PATH. The cover is sourced from the repository. The build uses the checked-in outputs.

```powershell
npm --prefix showcase run media:workbench
node showcase/scripts/social-card.mjs
```

The workflow creates comparison artifacts for revamp branches and restricts GitHub Pages publication to `main`. Local builds do not publish the site. Existing root homepage, reader content, credentials and original untracked directories are preserved.
