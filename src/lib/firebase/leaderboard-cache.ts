import type { BoardRow } from "@/lib/game/leaderboard";

// This module never imports Firestore: pages that only clear the cache after a write must not load it for that.

/** How long a read is reused, so moving between pages does not spend Spark reads (ARCHITECTURE §11.4). */
export const LEADERBOARD_CACHE_MS = 60_000;

let cached: { at: number; rows: BoardRow[] } | null = null;
let inFlight: Promise<BoardRow[]> | null = null;
// Bumped by every clear, so a read that started before it is not kept as fresh.
let generation = 0;

/**
 * The rows kept from the last read when younger than 60 s, else `read()` (shared while in flight). A failed read is not
 * kept, so trying again reads again.
 */
export function cachedLeaderboard(read: () => Promise<BoardRow[]>): Promise<BoardRow[]> {
  if (cached && Date.now() - cached.at < LEADERBOARD_CACHE_MS) return Promise.resolve(cached.rows);
  if (inFlight) return inFlight;
  const gen = generation;
  const attempt = read().then(
    (rows) => {
      if (gen === generation) {
        cached = { at: Date.now(), rows };
        inFlight = null;
      }
      return rows;
    },
    (err: unknown) => {
      if (gen === generation) inFlight = null;
      throw err;
    },
  );
  inFlight = attempt;
  return attempt;
}

/**
 * Forgets the kept rows and any read in flight. Called after the player's own row changed (nickname, hiding, a
 * completed level), so the board does not show the old row for up to 60 s.
 */
export function clearLeaderboardCache(): void {
  cached = null;
  inFlight = null;
  generation += 1;
}
