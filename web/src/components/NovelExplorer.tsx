"use client";

import { useEffect, useMemo, useState } from "react";
import type { LibraryEntry, VisualNovel } from "@/types/novel";
import { GENRE_SHELVES, availableShelves, inShelf } from "@/lib/genres";
import { LIBRARY_FILTER_EVENT, type LibraryFilterRequest } from "@/lib/library-events";
import { seriesName } from "@/lib/series";
import NovelCard from "./NovelCard";
import VisualNovelCard from "./VisualNovelCard";

type Filters = { q: string; format: string; genre: string; mood: string; series: string; length: string; status: string; sort: string };
const defaults: Filters = { q: "", format: "all", genre: "all", mood: "all", series: "all", length: "all", status: "all", sort: "newest" };
const SORTS: [string, string][] = [["newest", "Newest first"], ["oldest", "Oldest first"], ["az", "Title A–Z"], ["za", "Title Z–A"], ["shortest", "Shortest read"], ["longest", "Longest read"]];
const LENGTHS: [string, string, (minutes: number) => boolean][] = [
  ["short", "Under 2 hours", (minutes) => minutes < 120],
  ["medium", "2 to 5 hours", (minutes) => minutes >= 120 && minutes < 300],
  ["long", "5 hours or more", (minutes) => minutes >= 300],
];
const LEGACY_SORTS: Record<string, string> = { library: "newest", chapters: "longest", series: "newest" };
const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
const capitalise = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const isVisual = (entry: LibraryEntry): entry is VisualNovel => "format" in entry;
const isComplete = (novel: LibraryEntry) => /^complete$/i.test(novel.status.trim());

export default function NovelExplorer({ entries }: { entries: LibraryEntry[] }) {
  const [filters, setFilters] = useState<Filters>(defaults);
  const [ready, setReady] = useState(false);
  const shelves = useMemo(() => availableShelves(entries), [entries]);
  const moods = useMemo(() => {
    const counts = new Map<string, number>();
    entries.forEach((novel) => new Set((novel.tone ?? []).map(normalize)).forEach((tone) => tone && counts.set(tone, (counts.get(tone) ?? 0) + 1)));
    return [...counts].filter(([, count]) => count >= 2).sort((a, b) => a[0].localeCompare(b[0]));
  }, [entries]);
  const seriesOptions = useMemo(() => [...new Map(entries.filter((novel) => novel.seriesId).map((novel) => [novel.seriesId!, seriesName(novel.seriesLabel, novel.seriesId)])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [entries]);
  const visualCount = useMemo(() => entries.filter(isVisual).length, [entries]);
  const showStatus = useMemo(() => entries.some(isComplete) && entries.some((novel) => !isComplete(novel)), [entries]);

  useEffect(() => {
    const sanitize = (value: Record<string, unknown>): Filters => {
      const text = (key: string) => (typeof value[key] === "string" ? (value[key] as string) : "");
      const genre = normalize(text("genre"));
      const legacyCategory = text("category");
      const series = text("series") || (legacyCategory === "series" ? "any" : legacyCategory === "standalone" ? "standalone" : "");
      const sort = LEGACY_SORTS[text("sort")] ?? text("sort");
      return {
        q: (text("q") || text("query")).slice(0, 300),
        format: ["text", "visual"].includes(text("format")) ? text("format") : "all",
        // Older links used exact genre tags; map them onto the broad shelf that contains them.
        genre: shelves.some((shelf) => shelf.key === genre) ? genre : GENRE_SHELVES.find((shelf) => genre && shelf.pattern.test(genre) && shelves.some((item) => item.key === shelf.key))?.key ?? "all",
        mood: moods.some(([key]) => key === normalize(text("mood"))) ? normalize(text("mood")) : "all",
        series: ["standalone", "any"].includes(series) || seriesOptions.some(([key]) => key === series) ? series : "all",
        length: LENGTHS.some(([key]) => key === text("length")) ? text("length") : "all",
        status: ["complete", "incomplete"].includes(text("status")) ? text("status") : "all",
        sort: SORTS.some(([key]) => key === sort) ? sort : "newest",
      };
    };
    const fromUrl = () => sanitize(Object.fromEntries(new URLSearchParams(window.location.search)));
    setFilters(fromUrl());
    setReady(true);
    const onPopState = () => setFilters(fromUrl());
    const onRequest = (event: Event) => {
      const detail = (event as CustomEvent<LibraryFilterRequest>).detail ?? {};
      setFilters((current) => sanitize({ sort: current.sort, ...detail }));
    };
    window.addEventListener("popstate", onPopState);
    window.addEventListener(LIBRARY_FILTER_EVENT, onRequest);
    return () => { window.removeEventListener("popstate", onPopState); window.removeEventListener(LIBRARY_FILTER_EVENT, onRequest); };
  }, [shelves, moods, seriesOptions]);

  // Filters live in the address so results can be refreshed and shared.
  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    ["category", "query"].forEach((key) => url.searchParams.delete(key));
    for (const [key, value] of Object.entries(filters)) { if (value === defaults[key as keyof Filters]) url.searchParams.delete(key); else url.searchParams.set(key, value); }
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }, [filters, ready]);

  const filtered = useMemo(() => {
    const query = normalize(filters.q);
    const lengthTest = LENGTHS.find(([key]) => key === filters.length)?.[2];
    const result = entries.filter((novel) => {
      if (filters.format !== "all" && isVisual(novel) !== (filters.format === "visual")) return false;
      if (filters.status === "complete" && !isComplete(novel) || filters.status === "incomplete" && isComplete(novel)) return false;
      if (filters.series === "standalone" && novel.seriesId || filters.series === "any" && !novel.seriesId) return false;
      if (!["all", "standalone", "any"].includes(filters.series) && novel.seriesId !== filters.series) return false;
      if (filters.genre !== "all" && !inShelf(novel.genre, filters.genre)) return false;
      if (filters.mood !== "all" && !(novel.tone ?? []).some((tone) => normalize(tone) === filters.mood)) return false;
      if (lengthTest && !lengthTest(novel.readingMinutes)) return false;
      return !query || normalize([novel.title, isVisual(novel) ? "visual novel" : "", novel.blurb ?? "", ...(novel.genre ?? []), ...(novel.tone ?? []), ...(novel.setting ?? []), seriesName(novel.seriesLabel, novel.seriesId)].join(" ")).includes(query);
    });
    if (filters.sort === "newest") return result;
    return [...result].sort((a, b) => {
      if (filters.sort === "oldest") return a.releaseOrder - b.releaseOrder;
      if (filters.sort === "az") return a.title.localeCompare(b.title, "en");
      if (filters.sort === "za") return b.title.localeCompare(a.title, "en");
      if (filters.sort === "shortest") return a.readingMinutes - b.readingMinutes || a.title.localeCompare(b.title, "en");
      return b.readingMinutes - a.readingMinutes || a.title.localeCompare(b.title, "en");
    });
  }, [entries, filters]);
  const activeCount = (Object.keys(defaults) as (keyof Filters)[]).filter((key) => key !== "sort" && filters[key] !== defaults[key]).length;
  const update = (key: keyof Filters, value: string) => setFilters((current) => ({ ...current, [key]: value }));
  const reset = () => setFilters((current) => ({ ...defaults, sort: current.sort }));

  return (
    <div className="catalogue" data-catalogue-ready={ready ? "true" : "false"}>
      <div className="catalogue-toolbar">
        <label className="catalogue-search">
          <span className="sr-only">Search novels by title, description, genre, mood, or series</span>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4.5 4.5" strokeLinecap="round" /></svg>
          <input type="search" value={filters.q} onChange={(event) => update("q", event.target.value)} placeholder="Search by title, genre or mood" disabled={!ready} autoComplete="off" />
        </label>
        <Select label="Sort by" value={filters.sort} disabled={!ready} onChange={(value) => update("sort", value)} options={SORTS} />
      </div>
      <div className="genre-chips" role="group" aria-label="Filter by genre">
        <button type="button" className="chip" aria-pressed={filters.genre === "all"} disabled={!ready} onClick={() => update("genre", "all")}>All genres</button>
        {shelves.map((shelf) => (
          <button key={shelf.key} type="button" className="chip" aria-pressed={filters.genre === shelf.key} disabled={!ready} onClick={() => update("genre", filters.genre === shelf.key ? "all" : shelf.key)}>
            {shelf.label} <span className="chip-count">{shelf.count}</span>
          </button>
        ))}
      </div>
      <div className="catalogue-filters">
        <Select label="Format" value={filters.format} disabled={!ready} onChange={(value) => update("format", value)} options={[["all", "Any format"], ["text", `Novels to read (${entries.length - visualCount})`], ["visual", `Visual novels to play (${visualCount})`]]} />
        <Select label="Mood" value={filters.mood} disabled={!ready} onChange={(value) => update("mood", value)} options={[["all", "Any mood"], ...moods.map(([key, count]): [string, string] => [key, `${capitalise(key)} (${count})`])]} />
        <Select label="Series" value={filters.series} disabled={!ready} onChange={(value) => update("series", value)} options={[["all", "All novels"], ["standalone", "Standalone novels"], ["any", "Any series"], ...seriesOptions]} />
        <Select label="Length" value={filters.length} disabled={!ready} onChange={(value) => update("length", value)} options={[["all", "Any length"], ...LENGTHS.map(([key, text]): [string, string] => [key, text])]} />
        {showStatus && <Select label="Status" value={filters.status} disabled={!ready} onChange={(value) => update("status", value)} options={[["all", "Any status"], ["complete", "Complete"], ["incomplete", "Ongoing"]]} />}
        {activeCount > 0 && <button type="button" className="catalogue-clear" onClick={reset}>Clear filters <span aria-hidden="true">×</span></button>}
      </div>
      <noscript><p className="catalogue-noscript">Search and filters need JavaScript. The complete collection is listed below, newest first, and every story can be read.</p></noscript>
      <p className="catalogue-count" role="status" aria-live="polite">{filtered.length === entries.length ? `Showing all ${entries.length - visualCount} novels and ${visualCount} visual novels` : `${filtered.length} of ${entries.length} stories match`}</p>
      {filtered.length
        ? <div className="catalogue-grid">{filtered.map((entry) => isVisual(entry) ? <VisualNovelCard key={entry.slug} visualNovel={entry} /> : <NovelCard key={entry.slug} novel={entry} />)}</div>
        : <div className="catalogue-empty"><h3>No novels match those filters</h3><p>Try a broader search, or clear the filters to see the whole collection.</p><button className="btn btn-secondary" type="button" onClick={reset}>Show every novel</button></div>}
    </div>
  );
}

function Select({ label, value, disabled, onChange, options }: { label: string; value: string; disabled: boolean; onChange: (value: string) => void; options: [string, string][] }) {
  return <label className="select-field"><span>{label}</span><select value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>{options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label>;
}
