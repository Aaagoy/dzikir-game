import { Flame } from "lucide-react";

/** Streak in days on a surface pill. A flame outline only (no fill) when the streak is 0. */
export function StreakBadge({ value }: { value: number }) {
  return (
    <p className="inline-flex min-h-11 items-center gap-1.5 rounded-control border-(length:--border-width) border-surface-border bg-surface px-3 text-base font-bold text-ink tabular-nums shadow-card theme-arcade:font-pixel">
      <Flame
        aria-hidden="true"
        className={`size-5 shrink-0 ${value > 0 ? "fill-track-fill text-ink" : "fill-none text-ink-muted"}`}
        strokeWidth={2}
      />
      <span aria-hidden="true">{value}</span>
      <span className="sr-only">{`Streak ${value} hari`}</span>
    </p>
  );
}
