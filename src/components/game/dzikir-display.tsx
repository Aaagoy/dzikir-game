"use client";

import { Check } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import type { LevelStep } from "@/content/types";

/** Lafal: 44 px on a phone, 56 px on a wide screen (DESIGN-SYSTEM §4). */
const ARABIC = "font-arabic text-[44px] leading-[1.6] lg:text-[56px]";

type DzikirDisplayProps = { step: LevelStep; done: number; stepLabel?: string };

/**
 * The dhikr being read: always the largest thing on the play screen (DESIGN-SYSTEM §1, §6). A repeated step shows
 * one phrase; a segmented step lists every segment, the active one in ink and kept in the middle of the list.
 */
export function DzikirDisplay({ step, done, stepLabel }: DzikirDisplayProps) {
  return (
    <section aria-label="Bacaan" className="flex w-full flex-col items-center gap-3 text-center">
      {stepLabel && <p className="text-sm font-semibold text-ink-muted">{stepLabel}</p>}
      {step.segments ? (
        <SegmentList segments={step.segments} done={done} />
      ) : (
        <div className="flex flex-col items-center gap-1">
          <p lang="ar" dir="rtl" className={`${ARABIC} text-ink`}>
            {step.arabic}
          </p>
          <p className="text-base font-semibold text-ink">{step.latin}</p>
        </div>
      )}
      <p className="max-w-[60ch] text-sm text-ink-muted">{step.meaning}</p>
    </section>
  );
}

function SegmentList({ segments, done }: { segments: NonNullable<LevelStep["segments"]>; done: number }) {
  const listRef = useRef<HTMLOListElement>(null);
  const reduceMotion = useReducedMotion();
  const active = Math.min(done, segments.length - 1);
  const allDone = done >= segments.length;

  useEffect(() => {
    // Scroll only the list (scrollIntoView would also move the page). The list is `relative`, so it is the
    // offsetParent of its items and offsetTop is measured from its top.
    const list = listRef.current;
    const item = list?.children[active] as HTMLElement | undefined;
    if (!list || !item || typeof list.scrollTo !== "function") return;
    const top = item.offsetTop - (list.clientHeight - item.offsetHeight) / 2;
    list.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? "auto" : "smooth" });
  }, [active, reduceMotion]);

  return (
    <ol
      ref={listRef}
      tabIndex={0}
      aria-label="Penggalan bacaan"
      className="relative flex max-h-[min(52dvh,28rem)] w-full flex-col gap-4 overflow-y-auto overscroll-contain px-2 py-6"
    >
      {segments.map((s, i) => {
        const passed = i < done;
        const current = i === active && !allDone;
        return (
          <li
            key={i}
            aria-current={current ? "step" : undefined}
            className={`flex flex-col items-center gap-1 rounded-card px-3 py-2 transition-colors duration-250 ${
              current ? "bg-surface/60 text-ink" : "text-ink-muted"
            }`}
          >
            <span lang="ar" dir="rtl" className={ARABIC}>
              {s.arabic}
            </span>
            <span className="flex items-center gap-1.5 text-base">
              {passed && (
                <>
                  <Check aria-hidden="true" className="size-4 shrink-0" strokeWidth={3} />
                  <span className="sr-only">Sudah dibaca:</span>
                </>
              )}
              <span className={current ? "font-semibold" : ""}>{s.latin}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
