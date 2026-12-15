"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * The finish chime (PRD §4.1 item 4): two soft notes synthesised with Web Audio (no audio file), played only after the
 * mic is off and the level is done, and only when the player has not switched it off. The setting lives in this
 * browser only (`localStorage["jariyah:sound"]`, "on" | "off", default "on").
 *
 * The chime has its own AudioContext and never touches the mic stream or the recognizer.
 */
export const SOUND_STORAGE_KEY = "jariyah:sound";

/** Peak gain of each note: soft, well under full scale. */
export const CHIME_MAX_GAIN = 0.12;

/** Two rising notes (E5 then A5), the second starting while the first fades: about 600 ms in all. */
const NOTES = [
  { frequency: 659.25, at: 0, duration: 0.32 },
  { frequency: 880, at: 0.18, duration: 0.42 },
] as const;
const ATTACK_S = 0.02;
/** Exponential ramps cannot reach 0. */
const SILENT = 0.0001;
/** Scheduled a little ahead of the context clock so the first attack is not clipped. */
const LEAD_S = 0.03;

/** The part of AudioContext the chime uses, so tests can pass a fake. */
export type ChimeContext = Pick<
  AudioContext,
  "state" | "currentTime" | "destination" | "resume" | "close" | "createOscillator" | "createGain"
>;
export type ChimeContextFactory = () => ChimeContext | null;

// --- Setting ---

// Set only when the last write to localStorage failed (blocked storage, quota), so the choice still holds for this
// visit even if reading still works and would return the older stored value. Cleared by the next successful write.
let memoryEnabled: boolean | null = null;
const listeners = new Set<() => void>();

/** True unless the player switched the chime off. */
export function readSoundEnabled(): boolean {
  if (memoryEnabled !== null) return memoryEnabled;
  try {
    return localStorage.getItem(SOUND_STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_STORAGE_KEY, enabled ? "on" : "off");
    memoryEnabled = null;
  } catch {
    memoryEnabled = enabled;
  }
  if (!enabled) releaseFinishChime();
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === SOUND_STORAGE_KEY) listener(); // another tab changed it
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The "Suara finis" switch: shared by the finish screen and the profile, kept in sync across tabs. */
export function useFinishSound(): { enabled: boolean; setEnabled(enabled: boolean): void } {
  // The server snapshot is the default ("on"); the stored value takes over after hydration.
  const enabled = useSyncExternalStore(subscribe, readSoundEnabled, () => true);
  const setEnabled = useCallback((next: boolean) => setSoundEnabled(next), []);
  return { enabled, setEnabled };
}

// --- Playback ---

let shared: ChimeContext | null = null;

function browserContext(): ChimeContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return Ctor ? new Ctor() : null;
}

function wake(ctx: ChimeContext) {
  // "suspended" before a gesture, "interrupted" on iOS after a call or another app took the audio.
  if (ctx.state !== "running") void ctx.resume().catch(() => {});
}

function contextFrom(factory: ChimeContextFactory): ChimeContext | null {
  if (shared && shared.state !== "closed") return shared;
  shared = factory();
  return shared;
}

/**
 * Makes (or wakes) the chime's AudioContext. Call it synchronously inside a user gesture (the "Mulai" click), so
 * autoplay rules (iOS Safari in particular) let the chime play later without one. Does nothing when switched off.
 * Never throws.
 */
export function prepareFinishChime(factory: ChimeContextFactory = browserContext): void {
  if (!readSoundEnabled()) return;
  try {
    const ctx = contextFrom(factory);
    if (ctx) wake(ctx);
  } catch {
    shared = null; // no Web Audio here: the finish is simply silent
  }
}

/**
 * Plays the chime now, unless switched off. Returns whether it was scheduled. Never throws: the sound is a nicety and
 * must not break the finish screen.
 */
export function playFinishChime(factory: ChimeContextFactory = browserContext): boolean {
  if (!readSoundEnabled()) return false;
  try {
    const ctx = contextFrom(factory);
    if (!ctx) return false;
    wake(ctx);
    const start = ctx.currentTime + LEAD_S;
    for (const note of NOTES) {
      const t = start + note.at;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(note.frequency, t);
      gain.gain.setValueAtTime(SILENT, t);
      gain.gain.linearRampToValueAtTime(CHIME_MAX_GAIN, t + ATTACK_S);
      gain.gain.exponentialRampToValueAtTime(SILENT, t + note.duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + note.duration);
    }
    return true;
  } catch {
    shared = null;
    return false;
  }
}

/** Closes the chime's AudioContext (leaving the play screen, or switching the sound off), so the audio hardware can rest. */
export function releaseFinishChime(): void {
  const ctx = shared;
  shared = null;
  if (ctx && ctx.state !== "closed") void ctx.close().catch(() => {});
}
