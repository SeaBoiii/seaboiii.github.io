<h1 align="center"><a href="https://seaboiii.github.io/"><img src="showcase/public/showcase-assets/media/social-card.jpg" width="100%" alt="Aleem Siddique · Product Development Engineer at AMD"></a></h1>

<p align="center">
  <a href="https://seaboiii.github.io/#experience"><strong>Engineering</strong></a> &nbsp; ✦ &nbsp;
  <a href="https://seaboiii.github.io/#work"><strong>Projects</strong></a> &nbsp; ✦ &nbsp;
  <a href="https://seaboiii.github.io/novel/#collection"><strong>All novels</strong></a> &nbsp; ✦ &nbsp;
  <a href="https://seaboiii.github.io/novel/three-steps-away/relationships/"><strong>Character atlas</strong></a>
</p>

At AMD, I help bring processors for game consoles and handhelds into production. After hours, you’ll usually find me working on a camera rig, building something you can play in a browser, or figuring out how two characters know each other.

## Five things you can try

| Project | Your first move |
| :--- | :--- |
| [**ICM Buddy**](https://seaboiii.github.io/#icm-buddy) | Move the lens during a long exposure and see how the city lights change. |
| [**Ridgefront**](https://seaboiii.github.io/#ridgefront) | Raise an army, then take control of a single soldier on the front line. |
| [**AI Rover Challenge**](https://seaboiii.github.io/#ai-rover) | Give the rover a rule and watch which sensor makes it turn. |
| [**Train a Tiny AI**](https://seaboiii.github.io/#train-a-tiny-ai) | Draw a few examples, label them, then try to fool your model. |
| [**Crosswinds in Sapa**](https://seaboiii.github.io/#crosswinds-in-sapa) | You’ve said “maybe” five times. You have until Friday to decide. |

## From the bookshelf

<p align="center">
  <a href="https://seaboiii.github.io/novel/the-ledger-of-ash/"><img src="images/the-ledger-of-ash-cover-320.webp" width="21%" alt="The Ledger of Ash"></a>
  <a href="https://seaboiii.github.io/novel/second-skin/"><img src="images/second-skin-cover-320.webp" width="21%" alt="Second Skin"></a>
  <a href="https://seaboiii.github.io/novel/crossroads-of-the-heart/"><img src="images/crossroads-of-the-heart-cover-320.webp" width="21%" alt="Crossroads of the Heart"></a>
  <a href="https://seaboiii.github.io/novel/my-childhood-friend-became-the-nations-idol/"><img src="images/my-childhood-friend-became-the-nations-idol-cover-320.webp" width="21%" alt="My Childhood Friend Became the Nation’s Idol"></a>
</p>

Pick a cover to start reading, or [browse the full library](https://seaboiii.github.io/novel/#collection) by genre, mood, or length. The reader remembers where you left off.

> **Three Steps Away**<br>
> Start with [*My Childhood Friend Became the Nation’s Idol*](https://seaboiii.github.io/novel/my-childhood-friend-became-the-nations-idol/). Recognise someone from another book? Open the [character atlas](https://seaboiii.github.io/novel/three-steps-away/relationships/), set the spoiler limit to the last volume you finished, and trace the connection.

## Behind the site

[![GitHub Pages deployment](https://github.com/SeaBoiii/seaboiii.github.io/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/SeaBoiii/seaboiii.github.io/actions/workflows/deploy.yml)

[Astro](showcase/README.md) builds the portfolio at `/`. [Next.js](web/README.md) turns the Markdown manuscripts into a static library and reader at `/novel/`. GitHub Actions assembles both into one GitHub Pages site.

<details>
<summary><strong>Run the complete site locally</strong></summary>

Use **Node.js 24** and run these commands from the repository root.

```sh
npm --prefix web ci
npm --prefix showcase ci
npm --prefix web run build
npm --prefix showcase run build
npm --prefix showcase run assemble
npm --prefix showcase run preview:facets
```

Open the [portfolio](http://127.0.0.1:4176/) or the [library](http://127.0.0.1:4176/novel/). Use this combined preview to check cover images, links between the two sites, and legacy pages.

For the portfolio alone, run `npm --prefix showcase run dev`.

</details>

<details>
<summary><strong>Repository map and deployment</strong></summary>

| Path | Contents |
| --- | --- |
| [showcase/](showcase/) | Astro pages, interactive demos, case studies, and media |
| [web/](web/) | Next.js catalogue, reader, and content checks |
| [novel/](novel/) | Markdown manuscripts, metadata, legacy indexes, and visual novel listings |
| [tools/](tools/README.md) | Novel Wizard, atlas generator, and image utilities |
| [index.html](index.html) | Original homepage, preserved for comparison |
| `images/`, `img/`, `assets/`, `css/`, `js/` | Covers, photographs, and legacy page assets |
| [Workflows](.github/workflows/) | Builds, review artifacts, and deployment |

The [deployment workflow](.github/workflows/deploy.yml) publishes **main**. Pull requests targeting main and pushes to `revamp/**` branches produce a **portfolio-comparison** artifact containing `showcase/site-dist/`.

The Astro homepage replaces the reader’s root page during assembly. Use plain `<a>` links from the reader back to the portfolio so the browser loads the Astro page.

[Design notes](.21st/DESIGN.md) · [Asset credits and production costs](showcase/ASSETS.md) · [Change history](changes.md)

</details>

<details>
<summary><strong>Publish a novel and maintain the atlas</strong></summary>

1. Run `python tools/novel_wizard.py` or double-click [launch_novel_wizard.cmd](tools/launch_novel_wizard.cmd). The [wizard](tools/README.md) supports DOCX import, formatted paste, and appending chapters.
2. Choose **New novel**, complete **Book details → Chapters → Cover → Review**, then select **Save novel**. The wizard updates the legacy index and prepares responsive covers.
3. Select **Build saved preview**, then **Open archive** or **Open catalogue**.

For each *Three Steps Away* release or chapter revision, review the published text and update the [atlas data](tools/three_steps_away_atlas.json) in the same pull request. Follow the [continuity instructions](AGENTS.md#three-steps-away) and [atlas guide](tools/README.md#three-steps-away-relationship-atlas-required-on-publication). The build checks coverage and regenerates the public atlas.

```sh
npm --prefix web run atlas:check
npm --prefix web run test:content
npm --prefix web run build
```

To refresh legacy cover markup and generate 320, 640, and 960 pixel JPEG and WebP variants, run

```sh
pip install pillow beautifulsoup4
python3 tools/optimize_and_update_index.py
```

Other utilities include [image optimisation](tools/optimize_images.py), [index generation](tools/generate_indexes.py), and front matter tools to [add](tools/add_front_matter.py) or [repair](tools/fix_front_matter.py) metadata.

</details>

---

<p align="center">
  <a href="https://www.linkedin.com/in/a1e3m/">LinkedIn</a> ·
  <a href="https://github.com/SeaBoiii">GitHub</a> ·
  <a href="mailto:seaboiiigamer@gmail.com">Email Aleem</a>
</p>

<sub>Thanks to Billy for the original homepage template. The current portfolio includes my photography and writing alongside 3D artwork and <a href="showcase/ASSETS.md">documented generated media</a>.</sub>
