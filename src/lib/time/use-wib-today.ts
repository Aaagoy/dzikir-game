"use client";

import { useSyncExternalStore } from "react";
import { toWibDate } from "./wib";

/** How often the shown date is re-read, so the streak display rolls over at 00.00 WIB. */
export const TODAY_TICK_MS = 60_000;

function subscribe(onChange: () => void): () => void {
  const id = setInterval(onChange, TODAY_TICK_MS);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(id);
    document.removeEventListener("visibilitychange", onChange);
  };
}

const today = () => toWibDate(new Date());
const noDateOnServer = () => null;

/**
 * Today's WIB date by the device clock, for showing the streak only (the stored streak is decided by the server).
 * Re-read every 60 s and when the tab becomes visible again; null while server rendering.
 */
export function useWibToday(): string | null {
  return useSyncExternalStore(subscribe, today, noDateOnServer);
}
