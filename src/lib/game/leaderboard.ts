import { addDays } from "@/lib/time/wib";

/** Streak to show for a stored row: 0 when last active before yesterday. */
export function effectiveStreak(row: { currentStreak: number; lastActiveDate: string | null }, today: string): number {
  return row.lastActiveDate === today || row.lastActiveDate === addDays(today, -1) ? row.currentStreak : 0;
}

export type BoardRow = {
  uid: string;
  nickname: string;
  currentStreak: number;
  bestStreak: number;
  totalReadings: number;
  lastActiveDate: string | null;
  streakSince: string | null;
};

export type DisplayRow = BoardRow & { shownStreak: number; rank: number };

function compareSince(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? -1 : 1;
}

/** Sorts rows for display (stale streaks shown as 0) and assigns ranks; identical keys share a rank. */
export function displayLeaderboard(rows: BoardRow[], today: string): DisplayRow[] {
  const withStreak = rows.map((r) => ({ ...r, shownStreak: effectiveStreak(r, today) }));
  const cmp = (a: (typeof withStreak)[number], b: (typeof withStreak)[number]): number =>
    b.shownStreak - a.shownStreak || b.totalReadings - a.totalReadings || compareSince(a.streakSince, b.streakSince);
  withStreak.sort((a, b) => cmp(a, b) || (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0));
  let rank = 0;
  return withStreak.map((r, i) => {
    if (i === 0 || cmp(withStreak[i - 1], r) !== 0) rank = i + 1;
    return { ...r, rank };
  });
}

function count(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

/** A "YYYY-MM-DD" date or null; undefined when the value is neither (a damaged field). */
function dateField(value: unknown): string | null | undefined {
  if (value === null) return null;
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
}

/**
 * A stored `leaderboard/{uid}` document as a board row, or null when any field is damaged: a broken row is left out
 * rather than shown with wrong numbers. Fields the board does not show (such as `updatedAt` on rows written before it
 * was removed) are dropped.
 */
export function toBoardRow(uid: string, data: Record<string, unknown> | undefined): BoardRow | null {
  if (!data || typeof data.nickname !== "string" || data.nickname.length === 0) return null;
  const currentStreak = count(data.currentStreak);
  const bestStreak = count(data.bestStreak);
  const totalReadings = count(data.totalReadings);
  const lastActiveDate = dateField(data.lastActiveDate);
  const streakSince = dateField(data.streakSince);
  if (currentStreak === null || bestStreak === null || totalReadings === null) return null;
  if (lastActiveDate === undefined || streakSince === undefined) return null;
  return { uid, nickname: data.nickname, currentStreak, bestStreak, totalReadings, lastActiveDate, streakSince };
}
