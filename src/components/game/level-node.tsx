import { BookOpen, Check, Lock } from "lucide-react";
import Link from "next/link";
import type { Level } from "@/content/types";

export type LevelNodeState = "locked" | "trial-locked" | "open" | "completed" | "current";

const STATUS: Record<LevelNodeState, string> = {
  locked: "Terkunci",
  "trial-locked": "Daftar",
  open: "Terbuka",
  completed: "Selesai",
  current: "Main sekarang",
};

const BADGE: Record<LevelNodeState, string> = {
  locked: "border-surface-border bg-surface text-ink-muted",
  "trial-locked": "border-surface-border bg-surface text-ink-muted",
  open: "border-ink bg-surface text-ink",
  completed: "border-success bg-surface text-success",
  current: "border-surface-border bg-accent text-on-accent motion-safe:animate-breathe",
};

const ROW =
  "flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-control py-1.5 pr-3 pl-1.5 text-left theme-arcade:rounded-none";

type LevelNodeProps = { level: Level; state: LevelNodeState; onOpenFunfact?: (levelId: number) => void };

/** One level on the map. Open, current and completed levels link to the play screen; trial-locked ones to /daftar. */
export function LevelNode({ level, state, onOpenFunfact }: LevelNodeProps) {
  const label = `Lv ${level.id} · ${level.title}`;
  const content = (
    <>
      <span
        aria-hidden="true"
        className={`flex size-11 shrink-0 items-center justify-center rounded-control border-(length:--border-width) text-base font-bold tabular-nums theme-arcade:font-pixel ${BADGE[state]}`}
      >
        {state === "completed" ? (
          <Check className="size-5" strokeWidth={3} />
        ) : state === "locked" || state === "trial-locked" ? (
          <Lock className="size-5" />
        ) : (
          level.id
        )}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className={`truncate text-sm font-semibold ${state === "locked" ? "text-ink-muted" : "text-ink"}`}>{label}</span>
        <span className={`text-xs ${state === "current" ? "font-semibold text-ink" : "text-ink-muted"}`}>{STATUS[state]}</span>
      </span>
    </>
  );

  return (
    <li className="flex items-center gap-1">
      {state === "locked" ? (
        <div className={ROW} aria-label={`${label}, terkunci`} role="group">
          {content}
        </div>
      ) : state === "trial-locked" ? (
        <Link href="/daftar" aria-label={`${label}, terkunci untuk tamu. Daftar untuk membuka`} className={`${ROW} hover:bg-ink/5`}>
          {content}
        </Link>
      ) : (
        <Link
          href={`/main/${level.id}`}
          aria-label={`${label}, ${STATUS[state].toLowerCase()}`}
          aria-current={state === "current" ? "step" : undefined}
          className={`${ROW} hover:bg-ink/5`}
        >
          {content}
        </Link>
      )}
      {state === "completed" && onOpenFunfact && (
        <button
          type="button"
          onClick={() => onOpenFunfact(level.id)}
          aria-label={`Funfact ${label}`}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-control text-ink hover:bg-ink/5"
        >
          <BookOpen aria-hidden="true" className="size-5" />
        </button>
      )}
    </li>
  );
}
