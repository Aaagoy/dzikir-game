"use client";

import { motion, useReducedMotion } from "motion/react";
import { Character } from "./character";
import { FinishMarker } from "./finish-marker";

type ProgressTrackProps = { index: number; total: number };

/**
 * The plane flies along the track: its position is `index / total` of the line's width (DESIGN-SYSTEM §6, §8).
 * A 300 ms spring per reading; with reduced motion it jumps straight to the new place.
 */
export function ProgressTrack({ index, total }: ProgressTrackProps) {
  const reduceMotion = useReducedMotion();
  const ratio = total > 0 ? Math.min(1, Math.max(0, index / total)) : 0;
  const transition = reduceMotion ? { duration: 0 } : { type: "spring" as const, duration: 0.3, bounce: 0.2 };
  return (
    <div
      role="progressbar"
      aria-label="Kemajuan level"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={Math.min(index, total)}
      className="flex w-full items-end gap-2 pl-6"
    >
      <div className="relative h-14 flex-1">
        <div className="absolute inset-x-0 bottom-3 h-2.5 rounded-control bg-track theme-malam:ring-1 theme-malam:ring-ink/20">
          <motion.div
            initial={false}
            animate={{ width: `${ratio * 100}%` }}
            transition={transition}
            className="h-full rounded-control bg-track-fill theme-malam:shadow-[0_0_10px_var(--track-fill)]"
          />
        </div>
        {/* `left` rather than a translated full-width layer: that layer would stick out and scroll the page. */}
        <motion.div
          initial={false}
          animate={{ left: `${ratio * 100}%` }}
          transition={transition}
          className="pointer-events-none absolute bottom-6 flex -translate-x-1/2"
        >
          <Character />
        </motion.div>
      </div>
      <FinishMarker />
    </div>
  );
}
