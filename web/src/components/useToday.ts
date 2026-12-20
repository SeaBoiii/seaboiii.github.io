"use client";

import { useSyncExternalStore } from "react";
import { localDayNumber } from "@/lib/daily";

function subscribe(onChange: () => void) {
  // Re-check when the reader returns to a tab left open overnight.
  const timer = window.setInterval(onChange, 60_000);
  window.addEventListener("focus", onChange);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("focus", onChange);
    document.removeEventListener("visibilitychange", onChange);
  };
}

/** The pre-rendered day during hydration, then the reader's local calendar day. */
export default function useToday(buildDay: number): number {
  return useSyncExternalStore(subscribe, () => localDayNumber(), () => buildDay);
}
