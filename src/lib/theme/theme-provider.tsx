"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { isThemePref, resolveTheme, THEME_STORAGE_KEY, type ResolvedTheme, type ThemePref } from "./resolve";

export type ThemeContextValue = {
  pref: ThemePref;
  resolved: ResolvedTheme;
  setPref(p: ThemePref): void;
};

export const ThemeContext = createContext<ThemeContextValue | null>(null);

/** How often the clock-based themes are resolved again (ARCHITECTURE §8). */
export const THEME_RECHECK_MS = 60_000;

// Set only when localStorage refuses a write (blocked storage), so the choice still holds for this visit.
let memoryPref: ThemePref | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function readPref(): ThemePref {
  if (memoryPref) return memoryPref;
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (isThemePref(stored)) return stored;
  } catch {
    // blocked storage: same as nothing stored
  }
  return "auto";
}

function writePref(pref: ThemePref) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, pref);
    memoryPref = null;
  } catch {
    memoryPref = pref; // storage refused the write: keep the choice in memory only
  }
  notify();
}

function subscribePref(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === THEME_STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage); // another tab changed the theme
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function subscribeClock(listener: () => void) {
  const unsubscribePref = subscribePref(listener);
  const timer = setInterval(listener, THEME_RECHECK_MS);
  const onVisible = () => {
    if (document.visibilityState === "visible") listener(); // phone woke up after a long sleep
  };
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    unsubscribePref();
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };
}

const currentResolved = () => resolveTheme(readPref(), new Date());
// A string snapshot keeps useSyncExternalStore stable between ticks that change nothing.
const resolvedKey = () => {
  const { theme, variant } = currentResolved();
  return `${theme}:${variant}`;
};

function applyToDocument({ theme, variant }: ResolvedTheme) {
  const html = document.documentElement;
  if (html.getAttribute("data-theme") !== theme) html.setAttribute("data-theme", theme);
  if (html.getAttribute("data-variant") !== variant) html.setAttribute("data-variant", variant);
}

/**
 * Holds the player's theme choice. The boot script already set <html> attributes before paint; this keeps them in
 * sync when the player picks a theme, another tab changes it, or the clock crosses 04.30 / 18.00.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Server snapshots match the CSS default (Fajar), so hydration renders the same markup as the server.
  const pref = useSyncExternalStore(subscribePref, readPref, () => "auto" as const);
  const key = useSyncExternalStore(subscribeClock, resolvedKey, () => "fajar:day");

  useEffect(() => {
    // Read the store rather than the rendered snapshot: during hydration that is still the server default, and
    // applying it would flash Fajar over the theme the boot script chose.
    applyToDocument(currentResolved());
  }, [pref, key]);

  const setPref = useCallback((p: ThemePref) => writePref(p), []);

  const value = useMemo<ThemeContextValue>(() => {
    const [theme, variant] = key.split(":") as [ResolvedTheme["theme"], ResolvedTheme["variant"]];
    return { pref, resolved: { theme, variant }, setPref };
  }, [pref, key, setPref]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used inside <ThemeProvider>");
  return value;
}
