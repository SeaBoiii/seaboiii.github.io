"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { requestLibraryFilter } from "@/lib/library-events";
import { loadMyList, MY_LIST_CHANGE_EVENT } from "@/lib/reader-state";

export default function HeaderMyListLink() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const sync = () => setCount(loadMyList().length);
    sync();
    window.addEventListener(MY_LIST_CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener(MY_LIST_CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, []);

  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    const shelf = document.getElementById("my-list");
    if (shelf) {
      event.preventDefault();
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      shelf.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      return;
    }
    if (requestLibraryFilter({ saved: "1" })) {
      event.preventDefault();
    }
  }

  return (
    <a href="/novel/?saved=1#collection" className="site-nav-mylist" onClick={onClick}>
      <span>My list</span>
      {count > 0 && <span className="site-nav-badge" aria-label={`${count} saved`}>{count}</span>}
    </a>
  );
}
