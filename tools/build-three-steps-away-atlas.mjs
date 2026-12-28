/**
 * Build and validate the Three Steps Away chart from its reviewed canon data.
 * The normal website build fails on any new/unreviewed series book or changed chapter.
 * It does not infer relationships from prose. Review the story, update the JSON,
 * and explicitly refresh the affected book's source fingerprints.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { renderAtlas } from "./render-three-steps-away-atlas.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const dataPath = path.join(here, "three_steps_away_atlas.json");
const templatePath = path.join(here, "three_steps_away_atlas_template.html");
const output = path.join(root, "web/public/novel/three-steps-away/relationships/index.html");
const novelRoot = path.join(root, "novel");
const relationships = JSON.parse(fs.readFileSync(path.join(here, "novel_relationships.json"), "utf8"));
const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
const relationTypes = new Set(["romance", "family", "friend", "work", "crossover", "past"]);
const errors = [];
const expect = (ok, msg) => { if (!ok) errors.push(msg); };
const isText = (v) => typeof v === "string" && v.trim().length > 0;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const args = process.argv.slice(2);
const refreshing = args[0] === "--refresh";
const checkOnly = args[0] === "--check";
if ((refreshing && (args.length !== 4 || args[2] !== "--note" || !isText(args[3]))) || (!refreshing && args.length > Number(checkOnly))) {
  console.error('Usage: node tools/build-three-steps-away-atlas.mjs [--check | --refresh <slug> --note "review summary"]');
  process.exit(2);
}

// Both canonical series metadata and front matter are checked. This catches a
// newly drafted book even if the author has forgotten to register it in one place.
const seriesSlugs = new Set(Object.entries(relationships)
  .filter(([, v]) => v.series_id === "three-steps-away").map(([slug]) => slug));
for (const entry of fs.readdirSync(novelRoot, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const index = path.join(novelRoot, entry.name, "index.md");
  if (!fs.existsSync(index)) continue;
  const text = fs.readFileSync(index, "utf8").replace(/^\uFEFF/, "");
  const front = text.match(/^---\s*\r?\n([\s\S]*?)\r?\n---/);
  if (!front) continue;
  if (/^series(?:_id)?\s*:\s*["']?three-steps-away["']?\s*(?:#.*)?$/im.test(front[1])) {
    seriesSlugs.add(entry.name);
    expect(relationships[entry.name]?.series_id === "three-steps-away",
      entry.name + ": add the Three Steps Away series metadata to tools/novel_relationships.json");
  }
}

function chapterFiles(slug) {
  if (!slugPattern.test(slug)) throw new Error("Invalid book slug: " + slug);
  const dir = path.join(novelRoot, slug);
  if (!fs.existsSync(dir)) throw new Error("Novel folder missing: " + slug);
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isFile() && /^(?:chapter|epilogue|prologue).*\.md$/i.test(entry.name))
    .map(entry => entry.name).sort();
}
function blobHash(bytes) {
  return crypto.createHash("sha1").update(Buffer.from("blob " + bytes.length + "\0")).update(bytes).digest("hex");
}
function chapterHashes(slug) {
  return Object.fromEntries(chapterFiles(slug).map(file => {
    const bytes = fs.readFileSync(path.join(novelRoot, slug, file));
    return [file, blobHash(bytes)];
  }));
}
function hasMatchingHash(slug, file, expected) {
  const bytes = fs.readFileSync(path.join(novelRoot, slug, file));
  if (blobHash(bytes) === expected) return true;
  // Windows checkouts may convert line endings. Ignore only that conversion,
  // not textual changes. Accept the original or normalized Git blob hash.
  const normalized = Buffer.from(bytes.toString("utf8").replace(/\r\n/g, "\n"), "utf8");
  return blobHash(normalized) === expected ||
    blobHash(Buffer.from(normalized.toString("utf8").replace(/\n/g, "\r\n"))) === expected;
}
function roman(number) {
  return [[1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]]
    .reduce((text,[value,symbol])=>{while(number>=value){text+=symbol;number-=value;}return text;},"");
}

expect(data.schemaVersion === 1, "Atlas schemaVersion must be 1");
for (const key of ["books","nodes","links"]) if (!Array.isArray(data[key])) throw new Error("Atlas requires array: " + key);
const nodeIds = new Set(data.nodes.map(n => n.id));
const bookIds = new Set(data.books.map(b => b.id));
const bookSlugs = new Set(data.books.map(b => b.slug));
expect(nodeIds.size === data.nodes.length, "Duplicate character IDs");
expect(bookIds.size === data.books.length, "Duplicate book IDs");
expect(bookSlugs.size === data.books.length, "Duplicate book slugs");
for (const slug of seriesSlugs) expect(bookSlugs.has(slug), slug + ": missing atlas book. Review the new manuscript and add a book, its leads, cast and new relationships to tools/three_steps_away_atlas.json");
for (const book of data.books) {
  expect(slugPattern.test(book.slug), "Invalid book slug: " + book.slug);
  expect(seriesSlugs.has(book.slug), book.slug + ": not registered in the Three Steps Away series");
  expect(isText(book.title) && isText(book.summary) && /^#[0-9a-f]{6}$/i.test(book.color), book.slug + ": title, summary and hex color required");
  const relation = relationships[book.slug];
  expect(Number.isInteger(book.order) && book.order > 0 && book.id === roman(book.order), book.slug + ": invalid reading order / Roman ID");
  expect(relation?.reading_order === book.order, book.slug + ": atlas order differs from series metadata");
  expect(book.status === "published", book.slug + ": official atlas must contain only published source canon");
  expect(Array.isArray(book.leads) && book.leads.length > 0 && book.leads.every(id => nodeIds.has(id)), book.slug + ": add valid lead character IDs");
  expect(Array.isArray(book.cast) && book.cast.length > 0 && book.cast.every(id => nodeIds.has(id)) && new Set(book.cast).size === book.cast.length, book.slug + ": add distinct valid cast character IDs");
  if (Array.isArray(book.leads) && Array.isArray(book.cast)) expect(book.leads.every(id => book.cast.includes(id)), book.slug + ": lead absent from cast list");
  for (const node of data.nodes.filter(n => n.book === book.id)) expect(book.cast?.includes(node.id), book.slug + ": primary-book cast missing " + node.id);
  expect(/^\d{4}-\d{2}-\d{2}$/.test(book.reviewed ?? "") && isText(book.reviewNote), book.slug + ": review date and note required");
}
const outputDir = path.dirname(output);
const portraitPattern = /^portraits\/[a-z0-9-]+\.webp$/;
const portraitTypes = new Set(["portrait", "placeholder"]);
for (const node of data.nodes) {
  expect(isText(node.id) && isText(node.name) && isText(node.role) && isText(node.desc) && isText(node.refs), "Incomplete character: " + node.id);
  expect(bookIds.has(node.book), "Character points to unknown primary book: " + node.id);
  expect(node.draft !== true, "Provisional character cannot be published as canon: " + node.id);
  expect(typeof node.portrait === "string" && portraitPattern.test(node.portrait), "Character missing valid portrait path: " + node.id);
  expect(portraitTypes.has(node.portraitType), "Character missing valid portraitType: " + node.id);
  if (typeof node.portrait === "string" && portraitPattern.test(node.portrait)) {
    expect(fs.existsSync(path.join(outputDir, node.portrait)), "Missing portrait asset for " + node.id + ": " + node.portrait);
  }
}
for (const edge of data.links) {
  expect(nodeIds.has(edge.a) && nodeIds.has(edge.b) && edge.a !== edge.b, "Dangling/self relationship: " + edge.a + " — " + edge.b);
  expect(relationTypes.has(edge.type) && isText(edge.label) && isText(edge.ref), "Invalid relationship or missing evidence: " + edge.a + " — " + edge.b);
  expect(edge.draft !== true, "Provisional relationship cannot be published as canon: " + edge.a + " — " + edge.b);
}
if (errors.length) {
  console.error("Three Steps Away atlas validation failed:\n" + errors.map(s => " - " + s).join("\n"));
  process.exit(1);
}

// Refresh is an explicit editorial attestation, never an automatic part of build.
if (refreshing) {
  const book=data.books.find(b=>b.slug===args[1]);
  if (!book) throw new Error("Add the reviewed book to the atlas before refreshing: " + args[1]);
  book.chapterSources=chapterHashes(book.slug);
  book.reviewed=new Date().toISOString().slice(0,10);
  book.reviewNote=args[3].trim();
  data.reviewedAt=data.books.map(b=>b.reviewed).sort().at(-1);
  fs.writeFileSync(dataPath,JSON.stringify(data,null,2)+"\n");
  console.log("Recorded chapter review for " + book.slug + ". Review the JSON diff and commit it with the manuscript.");
}

for (const book of data.books) {
  const files=chapterFiles(book.slug);
  const recorded=book.chapterSources;
  expect(files.length>0, book.slug + ": no chapter files");
  expect(recorded && typeof recorded==="object" && !Array.isArray(recorded),book.slug+": missing chapter review fingerprints");
  if (!recorded || typeof recorded!=="object") continue;
  const added=files.filter(file=>!(file in recorded));
  const removed=Object.keys(recorded).filter(file=>!files.includes(file));
  const changed=files.filter(file=>file in recorded && (!/^[a-f0-9]{40}$/.test(recorded[file]) || !hasMatchingHash(book.slug,file,recorded[file])));
  if (added.length || removed.length || changed.length) {
    errors.push(book.slug + ": source changed (new: " + (added.join(", ")||"none") +
      "; removed: " + (removed.join(", ")||"none") + "; edited: " + (changed.join(", ")||"none") +
      "). Read the changes, update the atlas cast/relationships, then run: node tools/build-three-steps-away-atlas.mjs --refresh " + book.slug + ' --note "describe canon review"');
  }
}
if (errors.length) {
  console.error("Three Steps Away atlas validation failed:\n" + errors.map(s=>" - "+s).join("\n"));
  process.exit(1);
}
const chapters=data.books.reduce((sum,b)=>sum+Object.keys(b.chapterSources).length,0);
console.log("Three Steps Away atlas validated: " + data.books.length + " books; " + data.nodes.length + " cast entries; " + data.links.length + " connections; " + chapters + " chapter sources.");
if (!checkOnly && !refreshing) {
  const template=fs.readFileSync(templatePath,"utf8");
  const script=fs.readFileSync(path.join(here,"three_steps_away_atlas.js"),"utf8");
  const html=renderAtlas(template,data,script);
  fs.mkdirSync(path.dirname(output),{recursive:true});
  fs.writeFileSync(path.join(path.dirname(output),"atlas.js"),script);
  fs.writeFileSync(output,html);
  console.log("Generated atlas: " + path.relative(root,output));
}
