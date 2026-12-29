"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { isInMyList, MY_LIST_CHANGE_EVENT, toggleMyList } from "@/lib/reader-state";

export function BookmarkIcon({ filled, size = 16 }: { filled: boolean; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-3.8L6 21V4.5Z" />
    </svg>
  );
}

interface Props {
  slug: string;
  title: string;
  variant?: "icon" | "button";
  className?: string;
}

export default function BookmarkButton({ slug, title, variant = "icon", className = "" }: Props) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const sync = () => setSaved(isInMyList(slug));
    sync();
    window.addEventListener(MY_LIST_CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener(MY_LIST_CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, [slug]);

  function onClick(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    setSaved(toggleMyList(slug));
  }

  const label = saved ? `Remove ${title} from My list` : `Add ${title} to My list`;

  if (variant === "button") {
    return (
      <button
        type="button"
        className={`btn btn-secondary bookmark-action-btn ${saved ? "is-saved" : ""} ${className}`.trim()}
        aria-pressed={saved}
        aria-label={label}
        onClick={onClick}
      >
        <BookmarkIcon filled={saved} size={17} />
        <span>{saved ? "In my list" : "My list"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      className={`bookmark-icon-btn ${saved ? "is-saved" : ""} ${className}`.trim()}
      aria-pressed={saved}
      aria-label={label}
      title={saved ? "Saved in My list — click to remove" : "Save to My list"}
      onClick={onClick}
    >
      <BookmarkIcon filled={saved} size={15} />
    </button>
  );
}
