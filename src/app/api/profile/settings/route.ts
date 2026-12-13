import { Timestamp } from "firebase-admin/firestore";
import { z } from "zod";

import { verifyRequest } from "@/lib/api/auth";
import { apiError, logRouteError } from "@/lib/api/errors";
import { leaderboardDocFor } from "@/lib/api/leaderboard-doc";
import { newUserDoc, type ThemeChoice, type UserDoc } from "@/lib/api/user-doc";
import { getAdmin } from "@/lib/firebase/admin";
import { THEME_PREFS } from "@/lib/theme/resolve";

// Node.js runtime is the default; `export const runtime` is not allowed with `cacheComponents` (Next 16).

const SettingsBody = z
  .object({
    theme: z.enum(THEME_PREFS as readonly [ThemeChoice, ...ThemeChoice[]]).optional(),
    hideFromLeaderboard: z.boolean().optional(),
  })
  .refine((b) => b.theme !== undefined || b.hideFromLeaderboard !== undefined);

/**
 * Saves the player's settings at `now`. Anyone may set `theme`; only registered players may set
 * `hideFromLeaderboard`. Hiding deletes `leaderboard/{uid}`; showing rebuilds it with `leaderboardDocFor`.
 */
export async function updateSettings(req: Request, now: Date): Promise<Response> {
  try {
    const user = await verifyRequest(req);
    if (!user) return apiError("UNAUTHENTICATED", "Sesi tidak valid. Muat ulang halaman lalu coba lagi.");

    const parsed = SettingsBody.safeParse(await req.json().catch(() => undefined));
    if (!parsed.success) return apiError("INVALID_REQUEST", "Permintaan tidak valid.");
    const { theme, hideFromLeaderboard } = parsed.data;
    if (user.isGuest && hideFromLeaderboard !== undefined) {
      return apiError("NOT_REGISTERED", "Fitur ini hanya untuk pemain terdaftar.");
    }

    const { db } = getAdmin();
    const userRef = db.collection("users").doc(user.uid);
    const boardRef = db.collection("leaderboard").doc(user.uid);

    const saved = await db.runTransaction(async (tx) => {
      const userSnap = await tx.get(userRef);
      const doc = userSnap.exists ? (userSnap.data() as UserDoc) : newUserDoc(user.isGuest, now);

      const fields: Partial<UserDoc> = { updatedAt: Timestamp.fromDate(now) };
      if (theme !== undefined) fields.theme = theme;
      if (hideFromLeaderboard !== undefined) fields.hideFromLeaderboard = hideFromLeaderboard;
      const next: UserDoc = { ...doc, ...fields };

      if (userSnap.exists) tx.update(userRef, fields);
      else tx.set(userRef, next);
      if (hideFromLeaderboard !== undefined) {
        const board = leaderboardDocFor(next, now);
        if (board) tx.set(boardRef, board);
        else tx.delete(boardRef);
      }
      return { theme: next.theme, hideFromLeaderboard: next.hideFromLeaderboard };
    });

    return Response.json(saved);
  } catch (err) {
    logRouteError("POST /api/profile/settings", err);
    return apiError("INTERNAL", "Terjadi kesalahan di server. Coba lagi sebentar lagi.");
  }
}

export async function POST(req: Request): Promise<Response> {
  return updateSettings(req, new Date());
}
