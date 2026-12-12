import type { Level } from "@/content/types";

export const MAX_RUN_MS = 3 * 60 * 60 * 1000;

/** Fastest plausible duration of a whole level: sum of units x minMsPerRep. */
export function minRunMs(level: Level): number {
  return level.steps.reduce(
    (total, step) => total + (step.segments ? step.segments.length : step.repeat) * step.minMsPerRep,
    0,
  );
}

export function validateRunDuration(level: Level, startedAt: Date, now: Date): "ok" | "TOO_FAST" | "EXPIRED" {
  const elapsed = now.getTime() - startedAt.getTime();
  if (elapsed > MAX_RUN_MS) return "EXPIRED";
  if (elapsed < minRunMs(level)) return "TOO_FAST";
  return "ok";
}
