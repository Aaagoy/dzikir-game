import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { toBoardRow, type BoardRow } from "@/lib/game/leaderboard";
import { getDb } from "./firestore";

/** How many rows the board shows (PRD §4.6). */
export const LEADERBOARD_LIMIT = 50;
/** How long a read is reused, so moving between pages does not spend Spark reads (ARCHITECTURE §11.4). */
export const LEADERBOARD_CACHE_MS = 60_000;

let cached: { at: number; rows: BoardRow[] } | null = null;
let inFlight: Promise<BoardRow[]> | null = null;

/**
 * The top rows of `leaderboard/*` in the stored order (the composite index of ARCHITECTURE §5.3), read once and kept in
 * memory for 60 s. A read already in flight is shared; a failed read is not kept, so trying again reads again. Damaged
 * documents are left out. The caller re-sorts with `displayLeaderboard` (broken streaks shown as 0).
 */
export function loadLeaderboard(): Promise<BoardRow[]> {
  if (cached && Date.now() - cached.at < LEADERBOARD_CACHE_MS) return Promise.resolve(cached.rows);
  if (inFlight) return inFlight;
  const read = getDocs(
    query(
      collection(getDb(), "leaderboard"),
      orderBy("currentStreak", "desc"),
      orderBy("totalReadings", "desc"),
      orderBy("streakSince", "asc"),
      limit(LEADERBOARD_LIMIT),
    ),
  ).then(
    (snap) => {
      const rows = snap.docs.flatMap((d) => toBoardRow(d.id, d.data()) ?? []);
      cached = { at: Date.now(), rows };
      inFlight = null;
      return rows;
    },
    (err: unknown) => {
      inFlight = null;
      throw err;
    },
  );
  inFlight = read;
  return read;
}

/** Forgets the kept result (tests). */
export function clearLeaderboardCache(): void {
  cached = null;
  inFlight = null;
}
