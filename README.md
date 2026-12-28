# Aleem Siddique’s portfolio

Personal engineering portfolio and fiction library, published through GitHub Pages. The homepage shows five selected projects that can be tried in the page, the work at AMD, and the novels. The library features different books every day and lists the newest first.

The two halves are separate builds that share one look: the portfolio is an Astro site in [`showcase/`](showcase/README.md), the library and reader a Next.js export in [`web/`](web/README.md). [.21st/DESIGN.md](.21st/DESIGN.md) describes the design, and [changes.md](changes.md) records why it changed. The original root `index.html` remains in the repository for comparison.

## Run the portfolio

Use **Node.js 24**. Run these commands from the repository root:

```powershell
npm --prefix web ci
npm --prefix showcase ci
npm --prefix web run build
npm --prefix showcase run build
npm --prefix showcase run assemble
npm --prefix showcase run preview:facets
```

Open **http://127.0.0.1:4176/** for the portfolio and **http://127.0.0.1:4176/novel/** for the novel library and reader. The feature branch produces a review artifact; only `main` publishes to GitHub Pages.

For portfolio development alone, run `npm --prefix showcase run dev`. Astro’s development server does not include the root reader or cover assets; use the combined preview to verify writing links, covers and preserved pages. See the [showcase guide](showcase/README.md) for browser checks and implementation details.

## Repository structure

| Location | Purpose |
| --- | --- |
| `showcase/` | Astro portfolio, in-page demos, case studies and media |
| `web/` | Next.js static-export novel library and chapter reader |
| `novel/` | Markdown stories, chapter metadata, legacy indexes and the list of visual novels |
| `index.html` | Original portfolio homepage, retained for comparison |
| `images/`, `img/`, `assets/`, `css/`, `js/` | Existing covers, photographs and static-page resources |
| `tools/` | Novel authoring, metadata and image utilities |
| `.github/workflows/` | Build, comparison artifacts and deployment automation |

The build combines the reader export with the portfolio. The Astro homepage overlays the reader’s root entrypoint, so links from the library to the portfolio must be plain `<a>` elements rather than Next.js links.

## Deployment and comparison

The workflow builds `main`, `revamp/**` branches and pull requests targeting `main`. Comparison builds upload a **`portfolio-comparison`** artifact containing `showcase/site-dist/`. Only `main` uploads and deploys a GitHub Pages artifact. Other branches never publish.

Asset sources, generation prompts and estimated provider costs are documented in [`showcase/ASSETS.md`](showcase/ASSETS.md). The current paid media estimate is **about US$0.83**, within the **SGD$28 Gemini cap** and **US$30 combined asset cap**. Credentials are used only during offline generation and are absent from the website.

## Novel workflow

Use the wizard to create or append chapters and keep the novel index up to date:

1. Run `python tools/novel_wizard.py` from the repository root, or double-click `tools/launch_novel_wizard.cmd`. See the [tool guide](tools/README.md).
2. Select **New novel** and follow **Book details → Chapters → Cover → Review**. Select **Save novel** to add it to the library. The wizard updates `novel/index.html` and prepares responsive cover images.
3. In Review, select **Build saved preview**, then **Open archive** or **Open catalogue**. The combined preview defaults to `http://127.0.0.1:4176`.

The wizard supports novel creation and chapter appending, automatic slugs and ordering, formatted HTML/RTF paste, DOCX import, and chapter navigation. Its legacy index output remains useful to the content workflow; the deployed reader is generated from the Markdown content by `web/`.

### Three Steps Away character atlas

The [character relationship atlas](https://seaboiii.github.io/novel/three-steps-away/relationships/) is built from reviewed canon data. Every new Three Steps Away book and chapter revision must update or explicitly re-review its atlas entry in the same publishing PR. `npm --prefix web run atlas:check` validates the coverage; the normal site build blocks stale charts. See [the authoring instructions](AGENTS.md#three-steps-away) and [atlas maintenance guide](tools/README.md#three-steps-away-relationship-atlas-required-on-publication).

### Image optimization

The optimizer updates legacy cover markup with responsive image sources and generates 320/640/960 JPG and WebP variants:

```powershell
pip install pillow beautifulsoup4
python3 tools/optimize_and_update_index.py
```

### Useful authoring scripts

- `tools/novel_wizard.py`: primary authoring tool.
- `tools/optimize_and_update_index.py`: cover optimization and legacy-index updates.
- `tools/optimize_images.py`: legacy image optimizer.
- `tools/generate_indexes.py`: index helpers.
- `tools/add_front_matter.py`, `tools/fix_front_matter.py`: metadata maintenance.

## Contact

[LinkedIn](https://www.linkedin.com/in/a1e3m/) · [GitHub](https://github.com/SeaBoiii) · [Email](mailto:seaboiiigamer@gmail.com)

## Acknowledgments

Billy’s original website template remains the starting point for the legacy homepage. The redesigned portfolio uses the project’s existing photographs, screenshots and writing alongside newly authored 3D and documented generated media.
