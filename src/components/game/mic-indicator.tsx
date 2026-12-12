"use client";

import { CircleAlert, Download, Ear, LoaderCircle, MicOff, Mic, Pause } from "lucide-react";
import { useReducedMotion } from "motion/react";
import type { MicState } from "@/lib/speech/engine-client";

/** RMS at which the meter dot is fully grown (same scale as the recognizer debug page). */
const RMS_FULL = 0.2;

const LABELS: Record<MicState, string> = {
  idle: "Siap",
  downloading: "Mengunduh model…",
  "loading-model": "Menyiapkan pengenal suara…",
  listening: "Mendengarkan…",
  paused: "Dijeda",
  denied: "Mikrofon tidak diizinkan",
  unsupported: "Browser ini belum didukung",
  error: "Terjadi galat",
  "mic-lost": "Mikrofon terputus",
};

const PROBLEM: readonly MicState[] = ["denied", "unsupported", "error", "mic-lost"];

function percent(progress: { loaded: number; total: number } | undefined): number {
  if (!progress || progress.total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.floor((progress.loaded / progress.total) * 100)));
}

function StateIcon({ state }: { state: MicState }) {
  const cls = "size-5 shrink-0";
  switch (state) {
    case "downloading":
      return <Download aria-hidden="true" className={cls} />;
    case "loading-model":
      return <LoaderCircle aria-hidden="true" className={`${cls} motion-safe:animate-spin`} />;
    case "listening":
      return <Ear aria-hidden="true" className={cls} />;
    case "paused":
      return <Pause aria-hidden="true" className={cls} />;
    case "denied":
    case "mic-lost":
      return <MicOff aria-hidden="true" className={`${cls} text-danger`} />;
    case "unsupported":
    case "error":
      return <CircleAlert aria-hidden="true" className={`${cls} text-danger`} />;
    default:
      return <Mic aria-hidden="true" className={cls} />;
  }
}

type MicIndicatorProps = { state: MicState; rms: number; progress?: { loaded: number; total: number } };

/**
 * Mic status as text (never colour alone). While listening a dot grows with the voice level. The status text is a
 * polite live region; the download percent sits outside it so it is readable but not announced on every tick.
 */
export function MicIndicator({ state, rms, progress }: MicIndicatorProps) {
  const reduceMotion = useReducedMotion();
  const level = state === "listening" ? Math.min(1, Math.max(0, rms / RMS_FULL)) : 0;
  const problem = PROBLEM.includes(state);
  return (
    <div
      className={`inline-flex min-h-11 items-center gap-2 rounded-control border-(length:--border-width) bg-surface px-4 text-sm font-semibold text-ink shadow-card ${
        problem ? "border-danger" : "border-surface-border"
      }`}
    >
      {state === "listening" ? (
        <span aria-hidden="true" className="relative flex size-5 shrink-0 items-center justify-center">
          <span
            className="size-2.5 rounded-control bg-success transition-transform duration-100 ease-out"
            style={{ transform: `scale(${reduceMotion ? 1 : 1 + level * 0.9})` }}
          />
        </span>
      ) : (
        <StateIcon state={state} />
      )}
      <span role="status" aria-live="polite">
        {LABELS[state]}
      </span>
      {state === "downloading" && <span className="tabular-nums">{percent(progress)}%</span>}
    </div>
  );
}
