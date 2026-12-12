"use client";

import { Info, RotateCcw, ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { Level } from "@/content/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type FunfactCardProps = { level: Level; onNext?: () => void; onRetry?: () => void; trialEnded?: boolean };

/**
 * The virtue of the level and its sources, word for word from levels.ts. "Level berikutnya" only when `onNext` is
 * given and the trial has not ended (the trial gate follows instead). Rises from below in 300 ms (DESIGN-SYSTEM §8).
 */
export function FunfactCard({ level, onNext, onRetry, trialEnded = false }: FunfactCardProps) {
  const reduceMotion = useReducedMotion();
  const { body, references, note } = level.funfact;
  const showNext = onNext !== undefined && !trialEnded;
  return (
    <motion.div
      // Same `initial` on server and client (no hydration mismatch); reduced motion only makes it instant.
      initial={{ y: 32 }}
      animate={{ y: 0 }}
      transition={reduceMotion ? { duration: 0 } : { duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
    >
      <Card highlighted className="flex flex-col gap-4">
        <h2 className="text-xl font-bold text-balance theme-arcade:font-pixel theme-arcade:text-lg">
          {`Lv ${level.id} · ${level.title}`}
        </h2>
        <p className="text-base leading-relaxed">{body}</p>
        {level.targetIsGameOnly && note && (
          <p className="flex items-start gap-2 text-sm text-ink-muted">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{note}</span>
          </p>
        )}
        <div className="flex flex-col gap-1">
          <h3 className="text-xs font-semibold text-ink-muted">Rujukan</h3>
          <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-muted">
            {references.map((ref) => (
              <li key={ref}>{ref}</li>
            ))}
          </ul>
        </div>
        {(showNext || onRetry) && (
          <div className="flex flex-wrap gap-3 pt-1">
            {showNext && (
              <Button variant="primary" onClick={onNext} className="flex-1">
                Level berikutnya
                <ArrowRight aria-hidden="true" className="size-5" />
              </Button>
            )}
            {onRetry && (
              <Button variant="secondary" onClick={onRetry} className={showNext ? "" : "flex-1"}>
                <RotateCcw aria-hidden="true" className="size-5" />
                Ulangi
              </Button>
            )}
          </div>
        )}
      </Card>
    </motion.div>
  );
}
