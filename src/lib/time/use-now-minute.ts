"use client";

import { useSyncExternalStore } from "react";

/** How often the clock is re-read. */
export const NOW_TICK_MS = 60_000;

function subscribe(onChange: () => void): () => void {
  const id = setInterval(onChange, NOW_TICK_MS);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(id);
    document.removeEventListener("visibilitychange", onChange);
  };
}

// Rounded down to the minute, so the snapshot stays the same between ticks (useSyncExternalStore needs that).
const nowMinute = () => Math.floor(Date.now() / NOW_TICK_MS) * NOW_TICK_MS;
const noClockOnServer = () => null;

/**
 * The device time in ms, rounded down to the minute, for display only (for example whether a 7-day wait looks over;
 * the server decides). Re-read every 60 s and when the tab becomes visible again; null while server rendering.
 */
export function useNowMinute(): number | null {
  return useSyncExternalStore(subscribe, nowMinute, noClockOnServer);
}
