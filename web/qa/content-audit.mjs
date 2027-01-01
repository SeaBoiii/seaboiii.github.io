import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

// Exercise the real server data modules without introducing a second test runtime.
const webRoot = fileURLToPath(new URL("../", import.meta.url));
const repoRoot = path.dirname(webRoot);
process.chdir(webRoot);
const require = createRequire(path.join(webRoot, "package.json"));
const ts = require("typescript");
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "novel-content-qa-"));
let checks = 0;
const check = (message, callback) => {
  try { callback(); checks++; }
  catch (error) { error.message = `${message}: ${error.message}`; throw error; }
};

try {
  for (const name of ["paths", "chapters", "series", "novels", "visual-novels", "daily"]) {
    const source = fs.readFileSync(path.join(webRoot, "src/lib", `${name}.ts`), "utf8");
    const compiled = ts.transpileModule(source, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
    }).outputText.replace(/from (["'])([^"']+)\1/g, (match, quote, specifier) => {
      if (specifier.startsWith("node:")) return match;
      if (specifier.startsWith("./")) return `from ${quote}${specifier}.mjs${quote}`;
      return `from ${quote}${pathToFileURL(require.resolve(specifier)).href}${quote}`;
    });
    fs.writeFileSync(path.join(scratch, `${name}.mjs`), compiled);
  }
  const { getAllNovels, getAllSeries, getNovel, getNovelReadingSequence } = await import(pathToFileURL(path.join(scratch, "novels.mjs")));
  const { getVisualNovels } = await import(pathToFileURL(path.join(scratch, "visual-novels.mjs")));
  const { dailyPicks } = await import(pathToFileURL(path.join(scratch, "daily.mjs")));
  const { getChapterList, getChapter, allChapterParams, getBranchChoicesAfter } = await import(pathToFileURL(path.join(scratch, "chapters.mjs")));
  const novels = getAllNovels();
  const params = allChapterParams();
  const atlas = JSON.parse(fs.readFileSync(path.join(repoRoot, "tools/three_steps_away_atlas.json"), "utf8"));
  const seriesSlugs = atlas.books.sort((a, b) => a.order - b.order).map(book => book.slug);
  check("Complete route inventory", () => {
    const root = path.join(repoRoot, "novel");
    const folders = fs.readdirSync(root, { withFileTypes: true }).filter(entry => entry.isDirectory());
    assert.equal(novels.length, folders.length);
    const chapterCount = folders.reduce((total, folder) => total + fs.readdirSync(path.join(root, folder.name))
      .filter(file => /^(chapter|prologue|epilogue).*\.md$/i.test(file)).length, 0);
    assert.equal(params.length, chapterCount);
    assert.equal(new Set(params.map(({ slug, chapter }) => `/novel/${slug}/${chapter}/`)).size, params.length);
    for (const { slug, chapter } of params) assert.ok(fs.existsSync(path.join(repoRoot, "novel", slug, `${chapter}.md`)));
  });
  check("Newest novels first, from the wizard's publication order", () => {
    // Novel Wizard appends each new book to the legacy index; unlisted folders are newer still.
    const html = fs.readFileSync(path.join(repoRoot, "novel/index.html"), "utf8");
    const slugs = new Set(novels.map((novel) => novel.slug));
    const published = [...new Set([...html.matchAll(/href=["']\/novel\/([^"'\/]+)\/["']/gi)].map((match) => match[1].toLowerCase()))].filter((slug) => slugs.has(slug));
    const listed = new Set(published);
    assert.deepEqual(novels.filter((novel) => listed.has(novel.slug)).map((novel) => novel.slug), [...published].reverse());
    assert.ok(novels.findIndex((novel) => listed.has(novel.slug)) === novels.filter((novel) => !listed.has(novel.slug)).length);
    const volumes = novels.filter((book) => book.seriesId === "three-steps-away").map((book) => book.readingOrder);
    assert.deepEqual(volumes, [...volumes].sort((a, b) => b - a), "Three Steps Away should appear newest volume first");
    assert.deepEqual(novels.map((novel) => novel.releaseOrder), novels.map((_, index) => novels.length - index));
    assert.deepEqual(novels.filter((novel) => novel.isNew).map((novel) => novel.slug), novels.slice(0, 3).map((novel) => novel.slug));
    assert.ok(novels.every((novel) => !Object.hasOwn(novel, "lastChapterMtime")));
  });
  check("Visual novels are complete, have covers and sit between the novels by release", () => {
    const visual = getVisualNovels();
    assert.equal(visual.length, 3);
    assert.deepEqual(visual.map((item) => item.releaseOrder), visual.map((item) => item.releaseOrder).sort((a, b) => b - a));
    for (const item of visual) {
      assert.ok(!getNovel(item.slug), `${item.slug} is also a text novel`);
      assert.ok(new URL(item.url).protocol === "https:" && item.url.endsWith("/"));
      assert.ok(item.title && item.blurb && item.genre?.length && item.tone?.length && item.highlights.length && item.readingMinutes > 0);
      for (const file of [`${item.slug}-cover.png`, ...[320, 640, 960].map((width) => `${item.slug}-cover-${width}.webp`)]) assert.ok(fs.existsSync(path.join(repoRoot, "images", file)), `missing images/${file}`);
    }
  });
  check("Daily spotlight changes every day and features every novel", () => {
    const id = (novel) => novel.slug;
    const start = 20000;
    let previous = dailyPicks(novels, id, start - 1, 3, "spotlight");
    const leads = new Map();
    for (let day = start; day < start + novels.length; day++) {
      const picks = dailyPicks(novels, id, day, 3, "spotlight");
      assert.equal(new Set(picks.map(id)).size, 3);
      assert.ok(picks.every((novel) => !previous.includes(novel)), `day ${day} repeats a pick from the day before`);
      assert.deepEqual(dailyPicks([...novels].reverse(), id, day, 3, "spotlight"), picks, "picks must not depend on input order");
      leads.set(picks[0].slug, (leads.get(picks[0].slug) ?? 0) + 1);
      previous = picks;
    }
    assert.equal(leads.size, novels.length);
  });
  check("Daily series changes every day", () => {
    const series = getAllSeries();
    assert.ok(series.length > 1);
    for (let day = 20000; day < 20400; day++) {
      assert.notEqual(dailyPicks(series, (item) => item.id, day, 1, "series")[0].id, dailyPicks(series, (item) => item.id, day + 1, 1, "series")[0].id);
    }
    for (const item of series) assert.ok(item.books.length > 1 && item.books.every((book) => book.seriesId === item.id));
  });
  for (const novel of novels) {
    const chapters = getChapterList(novel.slug);
    check(`Valid reading estimates: ${novel.slug}`, () => {
      assert.equal(novel.chapterCount, chapters.length);
      assert.ok(novel.wordCount > 0 && Number.isInteger(novel.wordCount));
      assert.equal(novel.wordCount, chapters.reduce((total, chapter) => total + chapter.wordCount, 0));
      assert.ok(novel.readingMinutes > 0);
      assert.equal(new Set(chapters.map((chapter) => chapter.slug)).size, chapters.length);
      for (const chapter of chapters) {
        assert.ok(chapter.wordCount > 0 && chapter.readingMinutes > 0);
        assert.equal(chapter.novelSlug, novel.slug);
      }
    });
  }
  for (const [slug, first, keys] of [["the-warmth-you-asked-for", 21, ["I", "II"]], ["senior-i-m-serious", 13, ["I", "II", "III", "IV"]], ["two-seats-reserved", 11, ["I", "II", "III"]]]) {
    for (let index = 0; index < keys.length; index++) {
      const chapter = await getChapter(slug, `Chapter${first + index}`);
      check(`Sequential epilogue ${slug}/${chapter.slug}`, () => {
        assert.equal(chapter.epilogueType, "sequential");
        assert.equal(chapter.epilogueKey, keys[index]);
        assert.equal(chapter.prev?.slug, `Chapter${first + index - 1}`);
        assert.equal(chapter.next?.slug, index < keys.length - 1 ? `Chapter${first + index + 1}` : undefined);
        assert.equal(getBranchChoicesAfter(slug, chapter.slug).length, 0);
      });
    }
  }
  for (const slug of ["as-if-you-never-left", "umrah-of-mercy"]) {
    const list = getChapterList(slug);
    const endings = list.filter((chapter) => chapter.epilogueType === "branching");
    const last = list.filter((chapter) => chapter.epilogueType !== "branching").at(-1);
    const chapter = await getChapter(slug, last.slug);
    check(`Parallel A/B choices: ${slug}`, () => {
      assert.deepEqual(endings.map((ending) => ending.epilogueKey), ["A", "B"]);
      assert.equal(chapter.next, undefined);
      assert.deepEqual(getBranchChoicesAfter(slug, last.slug).map((ending) => ending.slug), endings.map((ending) => ending.slug));
    });
    for (const ending of endings) {
      const chapter = await getChapter(slug, ending.slug);
      check(`Independent ending ${slug}/${ending.slug}`, () => {
        assert.equal(chapter.prev?.slug, last.slug);
        assert.equal(chapter.next, undefined);
        assert.equal(chapter.branchSiblings?.length, 1);
        assert.notEqual(chapter.branchSiblings[0].slug, ending.slug);
      });
    }
  }
  check("Only the two authored books expose alternate endings", () => {
    assert.deepEqual(novels.filter((novel) => getChapterList(novel.slug).some((chapter) => chapter.epilogueType === "branching")).map((novel) => novel.slug).sort(), ["as-if-you-never-left", "umrah-of-mercy"]);
  });
  check("Known series and standalone sequel order", () => {
    assert.deepEqual(getNovelReadingSequence(getNovel("the-heiress-who-couldnt-marry")).map((novel) => novel.slug), seriesSlugs);
    assert.equal(getChapterList("a-man-with-considerable-shelving").length, 17);
    assert.equal(getNovel("a-man-with-considerable-shelving").gallery.length, 34);
    assert.equal(getChapterList("a-man-with-considerable-shelving").at(-1).slug, "Epilogue");
    assert.equal(getChapterList("the-heiress-who-couldnt-marry").length, 21);
    assert.deepEqual(getNovelReadingSequence(getNovel("two-seats-closer")).map((novel) => novel.slug), ["two-seats-apart", "two-seats-closer", "two-seats-reserved"]);
    assert.deepEqual(getNovelReadingSequence(getNovel("the-silk-of-fate")).map((novel) => novel.slug), ["crossroads-of-the-heart", "the-silk-of-fate"]);
    assert.deepEqual(getNovelReadingSequence(getNovel("where-we-learned-to-stay")).map((novel) => novel.slug), ["the-seats-we-left-empty", "where-we-learned-to-stay"]);
    assert.deepEqual(getNovelReadingSequence(getNovel("echoes-of-us")).slice(0, 2).map((novel) => novel.slug), ["the-abix-chronicle", "echoes-of-us"]);
    assert.deepEqual(getNovelReadingSequence(getNovel("a-polite-distance")).map((novel) => novel.slug), seriesSlugs);
    assert.equal(getChapterList("a-polite-distance").length, 16);
    const smile = getNovel("the-girl-who-made-everyone-smile");
    const smileChapters = getChapterList(smile.slug);
    assert.equal(smile.readingOrder, 8);
    assert.equal(smileChapters.length, 21);
    assert.equal(smile.gallery.length, 21);
    assert.equal(smileChapters.at(-1).slug, "Epilogue");
    assert.ok(smileChapters.every((chapter) => chapter.wordCount >= 2000));
    for (const image of smile.gallery) assert.ok(fs.existsSync(path.join(repoRoot, image.url.replace(/^\//, ""))), "missing " + image.url);
  });

  // Compare every chapter with its original renderer. Only a redundant leading H1
  // may disappear; dialogue, scene headings and all other rendered content stay intact.
  const matter = require("gray-matter");
  const { unified } = await import(pathToFileURL(require.resolve("unified")));
  const plugin = async (name) => (await import(pathToFileURL(require.resolve(name)))).default;
  const originalRenderer = unified().use(await plugin("remark-parse")).use(await plugin("remark-gfm")).use(await plugin("remark-rehype"), { allowDangerousHtml: true }).use(await plugin("rehype-stringify"), { allowDangerousHtml: true });
  const normalize = (title) => title.normalize("NFKC").toLocaleLowerCase("en").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  let redundantHeadings = 0;
  for (const { slug, chapter: chapterSlug } of params) {
    const { content } = matter(fs.readFileSync(path.join(repoRoot, "novel", slug, `${chapterSlug}.md`), "utf8"));
    const chapter = await getChapter(slug, chapterSlug);
    let expected = String(await originalRenderer.process(content));
    const leading = content.match(/^\s*#\s+(.+?)(?:\s+#+)?\s*(?:\r?\n|$)/);
    if (leading && [chapter.title, chapter.label, chapter.displayTitle, `${chapter.label} ${chapter.displayTitle}`].some((title) => title && normalize(title) === normalize(leading[1]))) {
      expected = expected.replace(/^<h1>[\s\S]*?<\/h1>\n?/, "");
      redundantHeadings++;
    }
    check(`Prose unchanged: ${slug}/${chapterSlug}`, () => assert.equal(chapter.html, expected));
  }
  assert.ok(redundantHeadings > 0, "The duplicate-heading preservation check must exercise real chapters.");
  console.log(`Content audit passed: ${checks} checks, ${novels.length} books, ${params.length} chapter/end routes, ${redundantHeadings} redundant headings removed without prose changes.`);
} finally {
  const resolved = fs.realpathSync(scratch);
  const tempRoot = fs.realpathSync(os.tmpdir());
  if (resolved.startsWith(`${tempRoot}${path.sep}novel-content-qa-`)) fs.rmSync(resolved, { recursive: true, force: true });
}
