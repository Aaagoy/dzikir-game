import { Timestamp } from "firebase-admin/firestore";
import { z } from "zod";

import { verifyRequest } from "@/lib/api/auth";
import { apiError, cooldownError, logRouteError, NICKNAME_INVALID_MESSAGE } from "@/lib/api/errors";
import { leaderboardDocFor } from "@/lib/api/leaderboard-doc";
import { type UserDoc } from "@/lib/api/user-doc";
import { getAdmin } from "@/lib/firebase/admin";
import { canChange, COOLDOWN_MS } from "@/lib/game/cooldown";
import { validateNickname } from "@/lib/game/nickname";

// Node.js runtime is the default; `export const runtime` is not allowed with `cacheComponents` (Next 16).

const NicknameBody = z.object({ nickname: z.string().max(100) });

type NicknameResult =
  | { kind: "ok"; nickname: string; nextChangeAt: Date }
  | { kind: "NO_PROFILE" | "NICKNAME_TAKEN" }
  | { kind: "COOLDOWN"; availableAt: Date };

/**
 * Changes a registered player's nickname at `now`, at most once per 7 x 24 h (the first nickname from register does
 * not count). One transaction frees the old `nicknames/{lower}` when the key changes, claims the new one, and updates
 * the user and the leaderboard row. A case-only change counts as a change. Resending the current nickname changes
 * nothing, so a lost response can be retried.
 */
export async function changeNickname(req: Request, now: Date): Promise<Response> {
  try {
    const user = await verifyRequest(req);
    if (!user) return apiError("UNAUTHENTICATED", "Sesi tidak valid. Muat ulang halaman lalu coba lagi.");
    if (user.isGuest) return apiError("NOT_REGISTERED", "Fitur ini hanya untuk pemain terdaftar.");

    const parsed = NicknameBody.safeParse(await req.json().catch(() => undefined));
    if (!parsed.success) return apiError("INVALID_REQUEST", "Permintaan tidak valid.");
    const valid = validateNickname(parsed.data.nickname);
    if (!valid.ok) return apiError("NICKNAME_INVALID", NICKNAME_INVALID_MESSAGE[valid.reason]);
    const { nickname, lower } = valid;

    const { db } = getAdmin();
    const userRef = db.collection("users").doc(user.uid);
    const newNameRef = db.collection("nicknames").doc(lower);
    const boardRef = db.collection("leaderboard").doc(user.uid);

    const result = await db.runTransaction(async (tx): Promise<NicknameResult> => {
      const [userSnap, newNameSnap] = await Promise.all([tx.get(userRef), tx.get(newNameRef)]);
      const doc = userSnap.exists ? (userSnap.data() as UserDoc) : null;
      if (!doc?.nickname || !doc.nicknameLower) return { kind: "NO_PROFILE" };

      const lastChangedAt = doc.nicknameChangedAt?.toDate() ?? null;
      if (doc.nickname === nickname) {
        const nextChangeAt = lastChangedAt ? new Date(lastChangedAt.getTime() + COOLDOWN_MS) : now;
        return { kind: "ok", nickname, nextChangeAt };
      }

      const allowed = canChange(lastChangedAt, now);
      if (!allowed.ok) return { kind: "COOLDOWN", availableAt: allowed.availableAt };
      if (newNameSnap.exists && (newNameSnap.data() as { uid: string }).uid !== user.uid) {
        return { kind: "NICKNAME_TAKEN" };
      }

      const oldNameRef = db.collection("nicknames").doc(doc.nicknameLower);
      const oldNameSnap = lower !== doc.nicknameLower ? await tx.get(oldNameRef) : null;

      const ts = Timestamp.fromDate(now);
      const fields = { nickname, nicknameLower: lower, nicknameChangedAt: ts, updatedAt: ts };
      const next: UserDoc = { ...doc, ...fields };

      // Only free the old nickname if it is still this player's. A case-only change keeps the same key.
      if (oldNameSnap?.exists && (oldNameSnap.data() as { uid: string }).uid === user.uid) tx.delete(oldNameRef);
      if (oldNameSnap || !newNameSnap.exists) tx.set(newNameRef, { uid: user.uid, createdAt: ts });
      tx.update(userRef, fields);
      const board = leaderboardDocFor(next, now);
      if (board) tx.set(boardRef, board);
      else tx.delete(boardRef);
      return { kind: "ok", nickname, nextChangeAt: new Date(now.getTime() + COOLDOWN_MS) };
    });

    switch (result.kind) {
      case "ok":
        return Response.json({ nickname: result.nickname, nextChangeAt: result.nextChangeAt.toISOString() });
      case "NO_PROFILE":
        return apiError("INVALID_REQUEST", "Lengkapi profil dulu.");
      case "COOLDOWN":
        return cooldownError(result.availableAt);
      case "NICKNAME_TAKEN":
        return apiError("NICKNAME_TAKEN", "Nickname ini sudah dipakai. Coba yang lain.");
    }
  } catch (err) {
    logRouteError("POST /api/profile/nickname", err);
    return apiError("INTERNAL", "Terjadi kesalahan di server. Coba lagi sebentar lagi.");
  }
}

export async function POST(req: Request): Promise<Response> {
  return changeNickname(req, new Date());
}
