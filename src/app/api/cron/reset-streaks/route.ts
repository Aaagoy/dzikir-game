import { createHash, timingSafeEqual } from "node:crypto";

import { type QueryDocumentSnapshot } from "firebase-admin/firestore";
import { connection } from "next/server";

import { apiError, logRouteError } from "@/lib/api/errors";
import { type UserDoc } from "@/lib/api/user-doc";
import { getAdmin } from "@/lib/firebase/admin";
import { addDays, toWibDate } from "@/lib/time/wib";

// Node.js runtime is the default; `export const runtime` is not allowed with `cacheComponents` (Next 16).

/** Users per page. Each one needs up to two writes (user + leaderboard row), so a page stays within 400 writes. */
const PAGE_SIZE = 200;

/** Whether the request carries `Authorization: Bearer ${CRON_SECRET}`. A missing or empty secret matches nothing. */
function isCronRequest(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const digest = (s: string) => createHash("sha256").update(s).digest();
  // Compare fixed-length digests so the check takes the same time whatever the header holds.
  return timingSafeEqual(digest(req.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`));
}

/** Whether a stored streak is broken at `yesterday`: still counted but last active before yesterday (WIB). */
function isBroken(streak: UserDoc["streak"] | undefined, yesterday: string): boolean {
  return !!streak && streak.current > 0 && streak.lastActiveDate !== null && streak.lastActiveDate < yesterday;
}

/**
 * Daily cron (Vercel, 00.05 WIB): sets `streak.current` and `leaderboard/{uid}.currentStreak` to 0 for every player
 * whose streak is broken at `now` (last active before yesterday, WIB). `best` and `since` stay as they are. Works in
 * pages; each page is one transaction that re-reads its users, so a player who finishes a level while the cron runs
 * keeps the streak the run just gave them.
 */
export async function resetStreaks(req: Request, now: Date): Promise<Response> {
  if (!isCronRequest(req)) return apiError("UNAUTHENTICATED", "Tidak diizinkan.");
  try {
    const { db } = getAdmin();
    const yesterday = addDays(toWibDate(now), -1);
    // Two range filters need the composite index `users: streak.lastActiveDate asc, streak.current asc`
    // (firestore.indexes.json). It reads only the streaks that need a reset, not every dormant player.
    const broken = db
      .collection("users")
      .where("streak.lastActiveDate", "<", yesterday)
      .where("streak.current", ">", 0)
      .orderBy("streak.lastActiveDate")
      .orderBy("streak.current")
      .limit(PAGE_SIZE);

    let reset = 0;
    let cursor: QueryDocumentSnapshot | undefined;
    for (;;) {
      const page = await (cursor ? broken.startAfter(cursor) : broken).get();
      if (page.empty) break;
      cursor = page.docs[page.docs.length - 1];

      const userRefs = page.docs.map((d) => d.ref);
      const boardRefs = page.docs.map((d) => db.collection("leaderboard").doc(d.id));
      reset += await db.runTransaction(async (tx) => {
        const users = await tx.getAll(...userRefs);
        const boards = await tx.getAll(...boardRefs);
        let count = 0;
        users.forEach((snap, i) => {
          if (!snap.exists || !isBroken((snap.data() as UserDoc).streak, yesterday)) return;
          tx.update(snap.ref, { "streak.current": 0 });
          if (boards[i].exists) tx.update(boardRefs[i], { currentStreak: 0 });
          count++;
        });
        return count;
      });

      if (page.size < PAGE_SIZE) break;
    }

    return Response.json({ reset });
  } catch (err) {
    logRouteError("GET /api/cron/reset-streaks", err);
    return apiError("INTERNAL", "Terjadi kesalahan di server. Coba lagi sebentar lagi.");
  }
}

export async function GET(req: Request): Promise<Response> {
  // With Cache Components a GET handler is prerendered at build time unless it waits for a request. Wait here,
  // outside resetStreaks' try/catch, so the prerender bail-out is not caught and logged as an INTERNAL error.
  await connection();
  return resetStreaks(req, new Date());
}
