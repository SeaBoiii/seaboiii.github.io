"use client";

import { useState, type FormEvent } from "react";
import { requestLibraryFilter } from "@/lib/library-events";

/** A plain GET form that also filters the catalogue in place on the library page. */
export default function HeaderSearch() {
  const [query, setQuery] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    if (requestLibraryFilter({ q: query.trim() })) event.preventDefault();
  }
  return (
    <form role="search" aria-label="Site" action="/novel/#collection" method="get" className="header-search" onSubmit={submit}>
      <label htmlFor="site-search" className="sr-only">Search all novels</label>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4.5 4.5" strokeLinecap="round" /></svg>
      <input id="site-search" name="q" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search novels" autoComplete="off" enterKeyHint="search" />
    </form>
  );
}
