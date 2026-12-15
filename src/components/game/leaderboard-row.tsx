import { Award, Flame } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";

export type LeaderboardRowVariant = "normal" | "me" | "top";

type LeaderboardRowProps = {
  rank: number;
  nickname: string;
  shownStreak: number;
  totalReadings: number;
  /**
   * "me" wins over "top": the player's own row in the top 3 keeps the top badge as well. A row whose shown streak is 0
   * is never marked as one of the top 3.
   */
  variant: LeaderboardRowVariant;
};

/**
 * One leaderboard entry (DESIGN-SYSTEM §7), an `<li>`. Initial avatar only: a photo is never shown here (PRD §4.6).
 * Total readings sit small under the nickname as the tie-breaker. The top 3 get an outlined rank badge and an award icon,
 * the player's own row a "Kamu" label and a tint, so neither is told by colour alone.
 */
export function LeaderboardRow({ rank, nickname, shownStreak, totalReadings, variant }: LeaderboardRowProps) {
  const me = variant === "me";
  const top = (variant === "top" || me) && rank <= 3 && shownStreak > 0;
  return (
    <li
      className={`flex min-h-14 items-center gap-3 rounded-control px-2 py-2 theme-arcade:rounded-none ${me ? "bg-accent/15" : ""}`.trim()}
    >
      <span className="sr-only">{`Peringkat ${rank}${top ? ", tiga teratas" : ""}`}</span>
      <span
        aria-hidden="true"
        className={`flex h-9 min-w-9 shrink-0 items-center justify-center px-1 text-sm font-bold tabular-nums theme-arcade:font-pixel ${
          top
            ? "rounded-control border-2 border-ink text-ink theme-arcade:border-(length:--border-width)"
            : "text-ink-muted"
        }`}
      >
        {rank}
      </span>
      <Avatar nickname={nickname} size={36} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span className="min-w-0 text-sm leading-snug font-semibold [overflow-wrap:anywhere] text-ink">{nickname}</span>
          {top && <Award aria-hidden="true" className="size-4 shrink-0 text-ink" strokeWidth={2.25} />}
          {me && (
            <span className="rounded-control bg-accent px-2 py-0.5 text-xs leading-none font-bold text-on-accent">Kamu</span>
          )}
        </span>
        <span className="text-xs text-ink-muted tabular-nums">{`${totalReadings.toLocaleString("id-ID")} bacaan`}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1 text-ink">
        <Flame
          aria-hidden="true"
          className={`size-5 shrink-0 ${shownStreak > 0 ? "fill-track-fill text-ink" : "fill-none text-ink-muted"}`}
          strokeWidth={2}
        />
        <span aria-hidden="true" className="text-base font-bold tabular-nums theme-arcade:font-pixel">
          {shownStreak}
        </span>
        <span aria-hidden="true" className="text-xs text-ink-muted">
          hari
        </span>
        <span className="sr-only">{`Streak ${shownStreak} hari`}</span>
      </span>
    </li>
  );
}
