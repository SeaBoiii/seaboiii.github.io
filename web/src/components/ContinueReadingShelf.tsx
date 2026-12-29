"use client";

import type { NovelSummary } from "@/types/novel";
import BookshelfSection from "./BookshelfSection";

export default function ContinueReadingShelf({ novels }: { novels: NovelSummary[] }) {
  return <BookshelfSection novels={novels} entries={novels} />;
}
