# Asset provenance and generation budget

## Current portfolio artwork

The December 2026 page reuses this artwork and adds no generated media:

- `icm-photograph.webp` is the photograph inside `icm-light-study.webp` (now only in the Git history), cropped to remove the white mat. Nothing in the picture was altered.
- `exposure-poster.webp` and `exposure-poster-small.webp` are frames of the page’s own long-exposure demo. They stand in for it before it runs and without JavaScript.
- `social-card.jpg` and `novels-archive.webp` are captures of the current homepage and library, made by `scripts/social-card.mjs` and `scripts/capture-library-preview.mjs`.

The images, recordings and marks of Classility, Potionality, Chip Challenge, silicon·self, Age of War, Nizam and Tetris were deleted when those projects left the showcase. The demo recordings, the workbench film and render, the `studies/` animations, `aleem.webp` and `icm-light-study.webp` followed, because no page used them. All of them remain in the Git history. The sections below are the history of earlier revisions and still mention them.

`media-gemini.mjs`, `media-omni-optimize.mjs` and `render-studies.py` made deleted files and are kept as a record.

The `.avif` files in `assemblies/`, `crosswinds/` and `ridgefront/` are the same pictures as the `.webp` files next to them, encoded from the same originals by the same scripts.

OpenAI Image Generation produced four transparent product sheets for the camera, processor package, book binding and twelve miniature project marks. The book sheet received a second image-generation pass to isolate its parts. The chapter presents the camera and chip as conceptual assemblies and the novel as an imagined clothbound edition. The reader uses its original covers.

`scripts/prepare-study-art.mjs` crops the three component cells, creates mobile and desktop WebP sheets under `public/showcase-assets/assemblies/`, and exports the square WebP marks of the projects on the site. CSS supplies depth and native scrolling controls the poses. The camera comparison uses the original hardware photo and photographic result. The colour classifier and rover route are small portfolio examples. Classility, the library and Crosswinds use original illustrations, covers and story text. The generation and recording notes below document previous revisions.

## Higgsfield facets revision — 15 November 2026

Higgsfield 3D Jutsu produced the editable fractured carbon specimen in [this private project](https://higgsfield.ai/3d-jutsu/a80f0d8c-46ed-46de-b334-742fe93c8587), verified revision 2. The portable `assets/motion/aleem-specimen.glb` is 67,684 bytes, with 15 independent shell pivots, a polished core and copper A/traces. `assets/motion/provenance.json` records its hashes, coordinate convention, operation IDs and visual checks. Reproducible construction source is `tools/motion/build_aleem_specimen.py`.

The portfolio loads this model and animates its real parts. Its matching desktop/mobile posters and silent 8-second MP4/WebM study are captures of the implemented scene; the 3D archive uses the author's existing cover artwork on native Three.js book geometry. There were **no paid generation submissions** in this revision and no Gemini credential access.

After building and assembling the site, run the comparison on 4176, set `SCENE_URL=http://127.0.0.1:4176`, and run `node showcase/scripts/render-workbench.mjs`. The script waits for the Higgsfield model, captures 192 deterministic frames, and creates both posters and video encodings. Both encodings are fully decoded during verification.

Assets belong to this portfolio unless a source below says otherwise. Generated studio visuals illustrate the portfolio's camera / engineering / writing themes; they do not depict AMD products or establish project results.

## Sources

| Files in `public/showcase-assets/media/` | Source and treatment |
| --- | --- |
| `icm-prototype.webp` | Existing photograph of the ICM Buddy prototype, copied from `portfolio/public/portfolio-assets/media/`. Visually inspected before reuse. |
| `icm-demo.mp4`, `icm-demo.webm` | Actual prototype footage from the repository's `img/icm_buddy.gif`, transcoded into silent H.264/VP9. No generated hardware footage. |
| `portrait.webp` | Original `img/a1e3m.jpg`; re-encoded to WebP without altering appearance or background. |
| `classility.webp`, `classility-demo.mp4`, `classility-demo.webm` | Fresh 1280×800 browser capture of [Classility](https://seaboiii.github.io/classility/), 2026-10-07. The recording opens the doors, answers twenty questions, and reaches the actual Paladin result. |
| `rover.webp`, `rover-demo.mp4`, `rover-demo.webm` | Fresh browser capture of [AMD AI Rover Challenge](https://seaboiii.github.io/amd_robotics/), 2026-10-07. Demonstrates local team setup, rule editing, the first movement simulator, and genuine failed-mission feedback. The clip deliberately preserves the observed outcome; it does not claim a completed mission. This is a browser simulation, not physical robot footage. |
| `tiny-ai.webp`, `tiny-ai-demo.mp4`, `tiny-ai-demo.webm` | Fresh local browser capture of the owner's public [Train a Tiny AI source](https://github.com/SeaBoiii/amd_trainatinyai/tree/315251c5c586de4a7da5f3503ad70e3d3d83e994), 2026-10-07. Demonstrates the Color Mixer Lab: eight user-supplied examples across four labels, then a real classifier prediction. No NPU benchmark or fabricated accuracy claim. The public Pages URL returned 404, so the original source was served locally without content edits. |
| `potionality.webp`, `nizam.webp`, `tetris.webp`, `age-of-war.webp`, `aleem.webp` | Existing photographs and real project screenshots copied from `portfolio/public/portfolio-assets/media/`, visually inspected before reuse. Their original capture dates are unknown. |
| `workbench-film.mp4`, `workbench-film.webm`, `workbench-film-poster.webp` | One eight-second 1280×720 Gemini Omni studio illustration, generated on 2026-10-07. MP4 compressed to H.264, WebM to VP9, unexpected source audio removed, poster extracted at one second. The camera moves subtly; the ends are not frame-identical, so use normal playback rather than advertising a seamless loop. |
| `workbench-poster.webp` | A capture of the actual website's procedural 3D scene. Used as the SSR, reduced-data, and unavailable-WebGL fallback. |
| `workbench-render.mp4`, `workbench-render.webm` | Deterministic capture of the actual React Three Fiber scene, produced by `scripts/render-workbench.mjs`; this is authored procedural 3D rather than an AI video. |
| `social-card.jpg` | Social preview composed from the real workbench render and the website's fonts by `scripts/social-card.mjs`. |

## Provider usage

Combined authorized maximum: **US$30**. Gemini Omni maximum: **SGD$28**. Only one paid generation was made; no paid retries, edits, extensions, or model substitutions were made.

| Provider | Result | Usage / estimated cost |
| --- | --- | --- |
| OpenAI Images | One attempted `gpt-image-2.5-sunburst-2026-09-08` generation through the bundled ImageGen CLI. HTTP 401 invalid environment credential; no image returned. | No successful generation; estimated image cost US$0. The CLI does not expose token usage. Do not treat the supplied environment key as verified. |
| Google Gemini | `gemini-omni-1.1-flash`, one 8-second 720p generation, completed. Read-only model listing authenticated first. | Response reports 174 input tokens, 46,336 video output tokens, 47,137 total output tokens, and 525 thought tokens. Video cost: `46,336 × US$17.50 / 1,000,000 = US$0.81088`. Including text/input/thinking gives about **US$0.83**, subject to provider billing interpretation. A conservative **US$1 / SGD$2 accounting reservation** covers this run; SGD$2 is a budget allowance, not a claimed exchange-rate conversion or invoice amount. |

Current estimate: **about US$0.83 combined**, with **SGD$2 reserved** against the SGD$28 Gemini cap. Provider billing is authoritative. Sanitized provider usage and prompts are preserved in `scripts/media-usage.json`; credentials and raw model responses are never part of deployed assets.

Prices checked against official [Google pricing](https://ai.google.dev/gemini-api/docs/pricing) and [OpenAI image model documentation](https://developers.openai.com/api/docs/models/gpt-image-2.5-sunburst). Omni uses the official [Interactions schema](https://ai.google.dev/api/interactions-api) and [video generation guide](https://ai.google.dev/gemini-api/docs/omni).

## Reproducing media

Run scripts from the repository root after installing the `showcase` dependencies. They use hidden headless Chromium and local ffmpeg; no website credential or production runtime API is needed.

```powershell
node showcase/scripts/media-optimize.mjs
node showcase/scripts/media-tiny-source.mjs
cd showcase/qa/tiny-source
npm ci --ignore-scripts
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 4188
# In a second terminal at the repository root:
node showcase/scripts/media-projects.mjs rover tiny-ai
```

`media-tiny-source.mjs` downloads only public source/config/model files into ignored QA scratch space. It records the source commit and does not deploy this separate application. Project recordings use actual controls and native keyboard interactions. Browser captures are silent, 1280×800 at 24fps, with H.264/VP9 and posters; generated footage is 1280×720 at 24fps. No background music was added.

The Gemini generator is offline only. It requires an explicit `--key-file <local-path>` and `--generate` flag, reads the file solely as credential data, uses headers rather than a credential URL, and prints only safe statuses and usage. The committed usage record and a local generation marker prevent accidental repeat requests. Any future new paid run needs a deliberate budget review and removal of both; there is no automatic retry.

The final OpenAI prompt is saved in `scripts/media-workbench-prompt.txt` (not used because authentication failed). The successful Gemini prompt is saved alongside sanitized usage in `scripts/media-usage.json`.

## Generated-video prompt

> Create an eight-second seamless silent 16:9 loop in a single continuous unbroken scene, no scene cuts. A refined creative engineering workbench on a cool off-white cyclorama (#F7F9FC): three distinct objects arranged in a spacious sculptural still life, a graphite camera lens with finely ribbed focusing ring and blue coated glass, a teal printed circuit module with silver traces and a small blank graphite compute chip, and a slim cobalt-blue clothbound book with cream pages and no text. Realistic materials and beautifully restrained product visualization, soft daylight, subtle shadows, white studio mood. Camera makes one very slow tiny clockwise orbit and returns to its starting position by the end. Objects remain perfectly rigid and still. No people, no hands, no letters, no logos, no interface, no extra objects. No dialogue, no music, no sound effects.

The generated result was inspected at 1, 4, and 7 seconds. It preserves the intended three objects and restrained palette; it does not return to precisely the original framing. The implementation therefore does not claim a seamless generated loop.

All supplied MP4/WebM files passed complete ffmpeg decoding. Fresh project posters and stable recorded results were visually inspected. The actual scene's render is also verified by the workbench pipeline.

## Cinematic revision

The `revamp/cinematic-dark` version uses the same paid provider outputs and incurs **no additional generation spend**. Its macro lens, circuit and opening book are authored Three.js geometry with local lighting and textures. Updated `workbench-poster.webp`, `workbench-poster-mobile.webp`, `workbench-render.mp4`, `workbench-render.webm` and `social-card.jpg` are captures of that scene. The mobile poster uses a centred composition rather than cropping the desktop scene.

All twelve marks under `public/showcase-assets/logos/` are transparent 128×128 native SVGs, about 6.7 KB combined. They contain no embedded raster images, external resources or typeset project names.

### Current library project evidence

`novels-archive.webp` is a new 1280×800 capture of the combined production preview's `/novel/` entrance, taken on 15 November 2026 after its real-cover 3D archive settled. The homepage, library project dialog and standalone case study share this asset. Its new filename refreshes browser caches that held the older library capture. Regenerate with `SITE_URL=http://127.0.0.1:4176 node showcase/scripts/capture-library-preview.mjs` using the current combined build.

The Independent Work library preview adds three CSS 3D volumes using the existing Crossroads of the Heart, Second Skin and The Ledger of Ash covers. Front, rear, spine and page surfaces form each linked book. The native chapter controller drives their depth. This update submitted zero paid generation jobs.

### Crosswinds in Sapa

The files in `public/showcase-assets/crosswinds/` come from the game at source commit [`6bc1b42`](https://github.com/SeaBoiii/visual_novel/tree/6bc1b42), made by `scripts/prepare-crosswinds-art.mjs`. Run it again when the game's art changes; it reads the published game unless `CROSSWINDS_URL` points at a local copy.

| Files | Source and treatment |
| --- | --- |
| `cast.webp`, `cast-tall.webp` | The title screen's picture, arranged by the game itself for a wide and a tall frame, without the lettering. |
| `pass*.webp`, `valley*.webp` | The Ô Quý Hồ pass in fog and in clear weather, cropped. |
| `dasha.webp`, `dasha-faces.webp` | The painting of Dasha, and the six of her twelve faces that the scene uses. |
| `places.webp`, `editor.webp` | Six of the places, and the story editor. |

The author made the paintings with an image model; the prompts are in the game's repository. No new media was generated for the portfolio. The words in `CrosswindsDemo.astro` are quoted from scenes `p_pass` and `p_lift`, so check them if those scenes change. The painting used before, `crosswinds-prologue.webp`, belonged to the previous version of the game and is in the Git history.

### Visual novel covers

`images/crosswinds-in-sapa-cover.png`, `images/return-to-me-cover.png` and `images/set-point-cover.png` are the library's covers for the games in `novel/visual-novels.json`. The first two were painted on 23 December 2026 with the image tool in Codex CLI, on the author's ChatGPT plan, so there was no separate charge. The smaller WebP and JPG files have the same sizes and settings as the novels' covers. The lettering is part of the paintings.

**Set Point.** The game's own title screen: the skyline, the three starting characters and the lettering. It was captured from [the game](https://github.com/SeaBoiii/set_point) at 512 × 768 and twice the pixels, without its menu. A cable and a drone behind the lettering were painted out. The paintings were made with Codex CLI for the game, and nothing new was generated for the library.

The prompts for the other two began with this line, and the pictures named below were attached with `-i`:

> $imagegen Make exactly one image with the built-in image generation tool, using the attached pictures as references, then stop. Don't write code, don't edit files, don't make variations.

**Crosswinds in Sapa.** Attached, from the game's repository: `tools/art/sheets/cast.webp`, `assets/art/places/terraces_clear.webp` and `assets/icons/share.jpg`.

> The front cover of a visual novel called "Crosswinds in Sapa". The first picture is its approved cast: five fictional women drawn by one artist. The second is the place. The third is the game's title screen, which shows the lettering.
>
> Portrait 2:3, 1024 by 1536, a finished book cover that fills the whole picture edge to edge.
>
> The five women stand together on a grassy ledge above the rice terraces of Sapa at sunrise, arranged as a cover rather than a line-up: a close group at two heights, overlapping at the shoulders, no face covered. Dasha (olive hooded parka, rust-red jumper, rucksack) is at the front left, nearest to us. Kira (long wine-red hair, navy blazer, white shirt, red pen) stands behind her to the right. Xin Yi (chestnut hair with a fringe, burnt-orange jumper) is in the middle. Suhaila (ivory-white hijab, teal nurse's tunic with a fob watch) is behind on the right. Jannah (dusty-rose hijab with a silver butterfly brooch, blue blouse, honey-yellow apron) is at the front right. Each one looks at us as if she is waiting for an answer: warm, amused, patient or guarded, in her own way. A crosswind blows from the left: it lifts loose hair, the ends of the hijabs, the parka's hood strings and a few blossom petals across the picture, and draws the last fog out of the valley. The two hijabs still cover all the hair, ears and neck.
>
> Keep every woman's face, features, skin tone, hair or hijab and clothes exactly as in the cast picture. Keep the drawing too: elegant modern webtoon and otome-game illustration, thin clean dark-brown linework, soft two-step cel shading, a slightly muted warm palette, one soft warm light from the upper left, muted plum shadows, and a thin pale warm-white rim light on the right. The terraces, the wooden house and the blue mountains are painted as in the second picture. All five are clearly adults in their thirties, tasteful and fully dressed.
>
> The title is part of the cover, in the sky above their heads, in the heavy, wide, rounded-corner poster capitals of the third picture: "CROSSWINDS" in cream across almost the full width, and "IN SAPA" smaller beneath it in deep pine green. Spell it exactly: CROSSWINDS IN SAPA. Keep the title clear of every head and at least a twentieth of the width from each edge. It must be easy to read when the cover is only 200 pixels wide.
>
> No other text anywhere, no author's name, no logo, no border, no buttons or game interface.

**Return to Me.** Attached: an earlier attempt that isn't used, and `public/assets/art/cg/cg-graduation-promise.webp` from the game's repository. The earlier attempt was painted from `cg-kallang-confession.webp` and the same school picture. Nobody's face is shown, because the story is inspired by real people.

> The front cover of a reflective visual novel called "Return to Me". The first picture is an earlier attempt: keep its drawing style, its sunset colours, its riverside, the man's clothes and the lettering of the title. The second picture, from the game, shows the school uniform. All the characters are drawn, fictionalised people.
>
> What was wrong with the first attempt: the boy looked as if he was standing in the river. There must be no person in the water. This time the boy is only a mirror reflection on the surface.
>
> Portrait 2:3, 1024 by 1536, a finished book cover that fills the whole picture edge to edge.
>
> The composition is a vertical mirror. The camera is low and level, straight behind the man, looking out over the Kallang River in Singapore at sunset. In the middle of the picture a young man in his late twenties stands upright on a narrow, wet stone ledge at the waterline, seen from directly behind: short black hair, the arms of his glasses just visible, cream shirt with rolled sleeves, dark trousers, pale shoes, arms relaxed, head slightly bowed. His whole figure is in the upper half of the picture, below the title.
>
> Directly below him, joined at the soles of his shoes, the glassy shallow water in front of us holds his reflection, upside down, its head towards the bottom edge of the picture, exactly as a real mirror reflection falls. But the reflection is the boy he used to be: the primary schoolboy of the second picture, also seen from behind, upside down, with short black hair, a pale blue uniform shirt, navy trousers and a school backpack on both shoulders. He is a little smaller than the man. He is flat on the water, made of its colours, crossed by a few thin horizontal ripples, with soft edges and the same sunset light. The sky, the lamps and the far bank are reflected upside down around him in the same water, so that it's clear at a glance that everything in the lower half is a reflection.
>
> On the right, further along the bank and small, a woman in a dusty-rose hijab, long cream top and brown skirt waits by a railing under a lamp that has just come on, turned towards him; her face is too far away to make out. Low trees and distant apartment blocks stand along the far bank under a sky of coral, rose and violet.
>
> Keep the mood quiet, hopeful and tender, with simple shapes and plenty of calm sky and water, so that it reads at a small size.
>
> The title is part of the cover, in the open sky at the top, in the same graceful high-contrast book serif and soft cream as the first picture, on two lines: "Return" and then "to Me", with the word "to" in italics. Spell it exactly: Return to Me. Keep it clear of his head and at least a twentieth of the width from each edge. It must be easy to read when the cover is only 200 pixels wide.
>
> No other text anywhere, no author's name, no logo, no border, no buttons or game interface.

### Ridgefront

The files in `public/showcase-assets/ridgefront/` and `logos/ridgefront.webp` come from [the game](https://github.com/SeaBoiii/ridgefront), made by `scripts/prepare-ridgefront.mjs` from a local clone. `source.json` names the commit.

| Files | Source and treatment |
| --- | --- |
| `engine.js` | The game's simulation and renderer, unmodified, packed into one file with esbuild. |
| `assets/art/` | The backdrops, strongholds and props that the three battles ask for, copied as they are. |
| `ctesiphon*.webp`, `embers*.webp`, `snows*.webp`, `unit-*.webp` | Staged battles and soldiers, drawn by the game's renderer. |
| `logo.webp`, `army.webp`, `ui-*.webp`, `acts.webp`, `logos/ridgefront.webp` | The game's logo, icon, README sheets and screenshots, resized. `acts.webp` joins four of them. |
| `reem-kufi-latin.woff2` | Reem Kufi, the game's typeface, under the SIL Open Font License in `reem-kufi-OFL.txt`. |

Soldiers and beasts are drawn in code. The author made the painted art with image models (OpenAI image generation and Higgsfield); `docs/artwork.md` in the game's repository describes it. No new media was generated for the portfolio.

### Engineering and identity project artwork

`icm-light-study.webp` is the original documented focus-and-zoom photograph of the Old Supreme Court in Singapore, verified against FYP commit `1223bb9773d3751d7870cc8230a1538940214519` and its README. The complete composition, white mat and watermark are retained. The supplied WebP is 960×535 and 89,926 bytes. Original SHA256 is `e8b53b4780fc3e89f8c223caa1d9b4c394a3e2a7b8d2991e2f8d2de9fd5c08d9`. [Original photograph](https://github.com/SeaBoiii/FYP/blob/1223bb9773d3751d7870cc8230a1538940214519/.images/_DSC9714-2%20copy%20Small.jpg).

`classility-paladin.webp` uses the original Paladin illustration from Classility commit `71a27abd625ea5229ffe4dfc092ab2355501e2cd`. The 1024×1536 PNG was encoded as a 480×720 WebP at quality 88, producing a 129,540-byte asset. Original SHA256 is `a0f589c64c6834b4609aa5a22182eaf3d1e39259652f1dfbc64ae991eb4158aa`. The archetype link resolves to the project's existing `/#/card/class_paladin` route. [Original illustration](https://github.com/SeaBoiii/classility/blob/71a27abd625ea5229ffe4dfc092ab2355501e2cd/src/assets/class_sprites/paladin.png).

Tiny AI's physical example tiles, classifier and output node are native CSS geometry. The rover, wheels, sensor arcs and ground plane are also authored CSS geometry. These illustrations explain the corresponding recorded experiences. All four original project videos and their native controls provide the working demonstrations. Paid generation submissions for this revision total zero.

| Mark | Source |
| --- | --- |
| ICM Buddy | Aperture geometry derived from the owner’s [original FYP logo](https://raw.githubusercontent.com/SeaBoiii/FYP/main/.images/logo.png), preserving its purple identity. |
| Classility, Novels Library, Potionality, Age of War, Nizam, Tetris | Mark-only adaptations of the owner’s existing `images/hub/*-logo.svg` artwork: shield, book, flask, blades, crescent/pavilion and blocks. Backgrounds and banner wordmarks removed. |
| silicon·self | Geometry adapted from the owner’s [public project favicon](https://raw.githubusercontent.com/SeaBoiii/amd_personality/main/public/favicon.svg). |
| Train a Tiny AI, AI Rover Challenge, AMD Chip Challenge, Crosswinds in Sapa | New original vector compositions: converging example nodes, sensor rover, modular chip and mountain/wind paths. |

The independent project marks do not use AMD’s corporate logo. The actual employer identity remains in the career section. New logos were checked as XML and rendered together on a dark contact sheet; asset requests passed.

## Camera, chip and novel studies

The previous hero used three original Blender Cycles models. Its chip is an illustrative package, and the novel uses the original The Ledger of Ash cover from the library. Each has two WebP stills and two silent H.264 motion clips under `public/showcase-assets/studies/`. Their historical renderer is `scripts/render-studies.py`.
