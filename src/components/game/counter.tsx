"use client";

import { Check } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

/** Targets above this are announced every tenth reading instead of every reading (DESIGN-SYSTEM §7). */
const ANNOUNCE_EACH_UP_TO = 33;
const ANNOUNCE_EVERY = 10;

function announcement(done: number, total: number, finished: boolean): string {
  if (finished) return `Selesai, ${total} dari ${total} bacaan`;
  const shown = total <= ANNOUNCE_EACH_UP_TO ? done : Math.floor(done / ANNOUNCE_EVERY) * ANNOUNCE_EVERY;
  return `${shown} dari ${total} bacaan`;
}

type CounterProps = { done: number; total: number; finished: boolean };

/**
 * Reading count. The digits always show the latest count; a separate polite live region speaks it at a pace a
 * screen reader can keep up with. The text in that region only changes when it should be announced.
 */
export function Counter({ done, total, finished }: CounterProps) {
  const reduceMotion = useReducedMotion();
  return (
    <div className="flex flex-col items-center">
      <p data-testid="counter-visual" className="flex items-baseline gap-2 font-bold tabular-nums">
        <span className="sr-only">{`${done} dari ${total} bacaan`}</span>
        <span aria-hidden="true" className="flex items-baseline gap-2">
          {/* Digits on the sky: accent is only AA-large there, and Arcade day needs ink (DESIGN-SYSTEM §3). */}
          <motion.span
            key={done}
            // `initial` stays the same on server and client (useReducedMotion is null on the server); reduced
            // motion only makes the transition instant.
            initial={{ y: 6 }}
            animate={{ y: 0 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="inline-block text-[40px] leading-none text-accent theme-arcade-day:text-ink theme-arcade:font-pixel"
          >
            {done}
          </motion.span>
          <span className="text-2xl leading-none text-ink-muted">/ {total}</span>
        </span>
      </p>
      <p aria-hidden={!finished} className={`mt-2 flex min-h-6 items-center gap-1.5 text-sm font-semibold text-ink ${finished ? "" : "invisible"}`}>
        <Check aria-hidden="true" className="size-4" strokeWidth={3} />
        Selesai
      </p>
      <p role="status" aria-live="polite" className="sr-only">
        {announcement(done, total, finished)}
      </p>
    </div>
  );
}
