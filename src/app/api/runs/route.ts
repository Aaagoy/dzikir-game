import { Timestamp } from "firebase-admin/firestore";
import { z } from "zod";

import { verifyRequest } from "@/lib/api/auth";
import { apiError, logRouteError } from "@/lib/api/errors";
import { completedLevelIds, newUserDoc, type UserDoc } from "@/lib/api/user-doc";
import { getAdmin } from "@/lib/firebase/admin";
import { canStartLevel } from "@/lib/game/unlock";

// Node.js runtime is the default; `export const runtime` is not allowed with `cacheComponents` (Next 16).

const StartBody = z.object({ levelId: z.int().min(1).max(20) });

/** Starts a run of `levelId` at server time `now`; a new run replaces any previous `activeRun`. */
export async function startRun(req: Request, now: Date): Promise<Response> {
  try {
    const user = await verifyRequest(req);
    if (!user) return apiError("UNAUTHENTICATED", "Sesi tidak valid. Muat ulang halaman lalu coba lagi.");

    const parsed = StartBody.safeParse(await req.json().catch(() => undefined));
    if (!parsed.success) return apiError("INVALID_REQUEST", "Permintaan tidak valid.");
    const { levelId } = parsed.data;

    const { db } = getAdmin();
    const ref = db.collection("users").doc(user.uid);
    const runId = crypto.randomUUID();

    const check = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const doc = snap.exists ? (snap.data() as UserDoc) : newUserDoc(user.isGuest, now);
      const result = canStartLevel(levelId, completedLevelIds(doc.levels), user.isGuest);
      if (result !== "ok") return result;

      const ts = Timestamp.fromDate(now);
      const activeRun = { runId, levelId, startedAt: ts };
      if (snap.exists) tx.update(ref, { activeRun, updatedAt: ts });
      else tx.set(ref, { ...doc, activeRun });
      return result;
    });

    switch (check) {
      case "ok":
        return Response.json({ runId });
      case "TRIAL_LIMIT":
        return apiError("TRIAL_LIMIT", "Level ini terbuka setelah kamu mendaftar.");
      case "LEVEL_LOCKED":
        return apiError("LEVEL_LOCKED", "Selesaikan level sebelumnya dulu.");
      case "NOT_FOUND":
        return apiError("INVALID_REQUEST", "Permintaan tidak valid.");
    }
  } catch (err) {
    logRouteError("POST /api/runs", err);
    return apiError("INTERNAL", "Terjadi kesalahan di server. Coba lagi sebentar lagi.");
  }
}

export async function POST(req: Request): Promise<Response> {
  return startRun(req, new Date());
}
