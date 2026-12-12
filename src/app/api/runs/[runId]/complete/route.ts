import { Timestamp } from "firebase-admin/firestore";
import { z } from "zod";

import { getLevel, levelTotalReadings } from "@/content/levels";
import { verifyRequest } from "@/lib/api/auth";
import { apiError } from "@/lib/api/errors";
import { completedLevelIds, type LevelProgress, type UserDoc } from "@/lib/api/user-doc";
import { getAdmin } from "@/lib/firebase/admin";
import { validateRunDuration } from "@/lib/game/run-validation";
import { nextStreak, type Streak } from "@/lib/game/streak";
import { canStartLevel } from "@/lib/game/unlock";
import { toWibDate } from "@/lib/time/wib";

// Node.js runtime is the default; `export const runtime` is not allowed with `cacheComponents` (Next 16).

const RunId = z.uuid();

type CompleteResult =
  | { kind: "ok"; streak: Streak; totalReadings: number; nextLevelUnlocked: boolean }
  | { kind: "RUN_NOT_FOUND" | "TOO_FAST" };

/** Completes the active run `runId` at server time `now`: counts readings, updates streak and leaderboard. */
export async function completeRun(req: Request, runId: string, now: Date): Promise<Response> {
  try {
    const user = await verifyRequest(req);
    if (!user) return apiError("UNAUTHENTICATED", "Sesi tidak valid. Muat ulang halaman lalu coba lagi.");
    if (!RunId.safeParse(runId).success) return apiError("INVALID_REQUEST", "Permintaan tidak valid.");

    const { db } = getAdmin();
    const ref = db.collection("users").doc(user.uid);
    const boardRef = db.collection("leaderboard").doc(user.uid);

    const result = await db.runTransaction(async (tx): Promise<CompleteResult> => {
      const snap = await tx.get(ref);
      if (!snap.exists) return { kind: "RUN_NOT_FOUND" };
      const doc = snap.data() as UserDoc;
      const run = doc.activeRun;
      const level = run && run.runId === runId ? getLevel(run.levelId) : undefined;
      if (!run || !level) return { kind: "RUN_NOT_FOUND" };

      const ts = Timestamp.fromDate(now);
      const duration = validateRunDuration(level, run.startedAt.toDate(), now);
      if (duration === "EXPIRED") {
        tx.update(ref, { activeRun: null, updatedAt: ts });
        return { kind: "RUN_NOT_FOUND" };
      }
      if (duration === "TOO_FAST") return { kind: "TOO_FAST" };

      const key = String(level.id);
      const prev: LevelProgress | undefined = doc.levels[key];
      const progress: LevelProgress = {
        firstCompletedAt: prev?.firstCompletedAt ?? ts,
        lastCompletedAt: ts,
        timesCompleted: (prev?.timesCompleted ?? 0) + 1,
      };
      const totalReadings = doc.totalReadings + levelTotalReadings(level);
      const streak = nextStreak(doc.streak, toWibDate(now));

      tx.update(ref, { [`levels.${key}`]: progress, totalReadings, streak, activeRun: null, updatedAt: ts });

      if (!user.isGuest && !doc.isAnonymous && doc.nickname && !doc.hideFromLeaderboard) {
        tx.set(boardRef, {
          nickname: doc.nickname,
          currentStreak: streak.current,
          bestStreak: streak.best,
          totalReadings,
          lastActiveDate: streak.lastActiveDate,
          streakSince: streak.since,
          updatedAt: ts,
        });
      }

      const completed = [...completedLevelIds(doc.levels), level.id];
      const nextId = level.id + 1;
      const nextLevelUnlocked = getLevel(nextId) !== undefined && canStartLevel(nextId, completed, user.isGuest) === "ok";
      return { kind: "ok", streak, totalReadings, nextLevelUnlocked };
    });

    switch (result.kind) {
      case "ok": {
        const { streak, totalReadings, nextLevelUnlocked } = result;
        return Response.json({ streak, totalReadings, nextLevelUnlocked });
      }
      case "TOO_FAST":
        return apiError("TOO_FAST", "Level selesai terlalu cepat. Ulangi dengan bacaan yang wajar.");
      case "RUN_NOT_FOUND":
        return apiError("RUN_NOT_FOUND", "Sesi main tidak ditemukan atau sudah berakhir. Mulai lagi levelnya.");
    }
  } catch {
    return apiError("INTERNAL", "Terjadi kesalahan di server. Coba lagi sebentar lagi.");
  }
}

export async function POST(req: Request, ctx: { params: Promise<{ runId: string }> }): Promise<Response> {
  const { runId } = await ctx.params;
  return completeRun(req, runId, new Date());
}
