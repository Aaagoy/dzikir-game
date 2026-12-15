import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { toBoardRow, type BoardRow } from "@/lib/game/leaderboard";
import { cachedLeaderboard } from "./leaderboard-cache";
import { getDb } from "./firestore";

export { LEADERBOARD_CACHE_MS, clearLeaderboardCache } from "./leaderboard-cache";

/** How many rows the board shows (PRD §4.6). */
export const LEADERBOARD_LIMIT = 50;

/**
 * The top rows of `leaderboard/*` in the stored order (the composite index of ARCHITECTURE §5.3), read once and kept in
 * memory for 60 s (`leaderboard-cache.ts`). A read already in flight is shared; a failed read is not kept, so trying
 * again reads again. Damaged documents are left out. The caller re-sorts with `displayLeaderboard` (broken streaks
 * shown as 0).
 */
export function loadLeaderboard(): Promise<BoardRow[]> {
  return cachedLeaderboard(() =>
    getDocs(
      query(
        collection(getDb(), "leaderboard"),
        orderBy("currentStreak", "desc"),
        orderBy("totalReadings", "desc"),
        orderBy("streakSince", "asc"),
        limit(LEADERBOARD_LIMIT),
      ),
    ).then((snap) => snap.docs.flatMap((d) => toBoardRow(d.id, d.data()) ?? [])),
  );
}
