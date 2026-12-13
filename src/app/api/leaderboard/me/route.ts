import { connection } from "next/server";

import { verifyRequest } from "@/lib/api/auth";
import { apiError, logRouteError } from "@/lib/api/errors";
import { type LeaderboardDoc } from "@/lib/api/leaderboard-doc";
import { type UserDoc } from "@/lib/api/user-doc";
import { getAdmin } from "@/lib/firebase/admin";
import { effectiveStreak } from "@/lib/game/leaderboard";
import { toWibDate } from "@/lib/time/wib";

// Node.js runtime is the default; `export const runtime` is not allowed with `cacheComponents` (Next 16).

type MeResponse = { rank: null } | { rank: number; shownStreak: number; totalReadings: number };

/**
 * The caller's leaderboard rank at `now` (ARCHITECTURE §6.5), or `{ rank: null }` when the player has no row: hidden,
 * or no nickname yet. Uses the shown streak (0 once broken, WIB of `now`) and two count aggregations:
 * `count(currentStreak > s) + count(currentStreak == s && totalReadings > t) + 1`. An approximation: other rows whose
 * stored streak is stale are still counted by their stored value until the daily cron resets them.
 */
export async function myRank(req: Request, now: Date): Promise<Response> {
  try {
    const user = await verifyRequest(req);
    if (!user) return apiError("UNAUTHENTICATED", "Sesi tidak valid. Muat ulang halaman lalu coba lagi.");
    if (user.isGuest) return apiError("NOT_REGISTERED", "Fitur ini hanya untuk pemain terdaftar.");

    const { db } = getAdmin();
    const board = db.collection("leaderboard");
    const [userSnap, rowSnap] = await Promise.all([
      db.collection("users").doc(user.uid).get(),
      board.doc(user.uid).get(),
    ]);
    const doc = userSnap.exists ? (userSnap.data() as UserDoc) : null;
    if (!doc?.nickname || doc.hideFromLeaderboard || !rowSnap.exists) {
      return Response.json({ rank: null } satisfies MeResponse);
    }

    const row = rowSnap.data() as LeaderboardDoc;
    const shownStreak = effectiveStreak(row, toWibDate(now));
    const t = row.totalReadings;
    const [higherStreak, sameStreakMoreReadings] = await Promise.all([
      board.where("currentStreak", ">", shownStreak).count().get(),
      board.where("currentStreak", "==", shownStreak).where("totalReadings", ">", t).count().get(),
    ]);
    // A stale own row (stored streak above the shown 0) is counted in the first term: do not rank above yourself.
    const self = row.currentStreak > shownStreak ? 1 : 0;
    const rank = higherStreak.data().count - self + sameStreakMoreReadings.data().count + 1;

    return Response.json({ rank, shownStreak, totalReadings: t } satisfies MeResponse);
  } catch (err) {
    logRouteError("GET /api/leaderboard/me", err);
    return apiError("INTERNAL", "Terjadi kesalahan di server. Coba lagi sebentar lagi.");
  }
}

export async function GET(req: Request): Promise<Response> {
  // With Cache Components a GET handler is prerendered at build time unless it waits for a request. Wait here,
  // outside myRank's try/catch, so the prerender bail-out is not caught and logged as an INTERNAL error.
  await connection();
  return myRank(req, new Date());
}
