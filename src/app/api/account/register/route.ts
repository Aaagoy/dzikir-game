import { Timestamp } from "firebase-admin/firestore";
import { z } from "zod";

import { verifyRequest } from "@/lib/api/auth";
import { apiError, logRouteError, NICKNAME_INVALID_MESSAGE } from "@/lib/api/errors";
import { leaderboardDocFor } from "@/lib/api/leaderboard-doc";
import { newUserDoc, type UserDoc } from "@/lib/api/user-doc";
import { getAdmin } from "@/lib/firebase/admin";
import { validateNickname } from "@/lib/game/nickname";

// Node.js runtime is the default; `export const runtime` is not allowed with `cacheComponents` (Next 16).

const RegisterBody = z.object({ nickname: z.string().max(100) });

type RegisterResult = { kind: "ok"; nickname: string } | { kind: "NICKNAME_TAKEN" | "HAS_OTHER_NICKNAME" };

/**
 * Sets the first nickname of a registered (non-guest) player at `now`: claims `nicknames/{lower}`, marks the user
 * registered and writes the leaderboard row, all in one transaction. Repeating it with the same nickname is a no-op.
 */
export async function registerAccount(req: Request, now: Date): Promise<Response> {
  try {
    const user = await verifyRequest(req);
    if (!user) return apiError("UNAUTHENTICATED", "Sesi tidak valid. Muat ulang halaman lalu coba lagi.");
    if (user.isGuest) return apiError("NOT_REGISTERED", "Fitur ini hanya untuk pemain terdaftar.");

    const parsed = RegisterBody.safeParse(await req.json().catch(() => undefined));
    if (!parsed.success) return apiError("INVALID_REQUEST", "Permintaan tidak valid.");
    const valid = validateNickname(parsed.data.nickname);
    if (!valid.ok) return apiError("NICKNAME_INVALID", NICKNAME_INVALID_MESSAGE[valid.reason]);
    const { nickname, lower } = valid;

    const { db } = getAdmin();
    const userRef = db.collection("users").doc(user.uid);
    const nameRef = db.collection("nicknames").doc(lower);
    const boardRef = db.collection("leaderboard").doc(user.uid);

    const result = await db.runTransaction(async (tx): Promise<RegisterResult> => {
      const [userSnap, nameSnap] = await Promise.all([tx.get(userRef), tx.get(nameRef)]);
      const doc = userSnap.exists ? (userSnap.data() as UserDoc) : newUserDoc(false, now);

      if (doc.nickname) {
        // A resend after a lost response: answer the same, change nothing.
        if (doc.nickname === nickname) return { kind: "ok", nickname };
        return { kind: "HAS_OTHER_NICKNAME" };
      }
      if (nameSnap.exists && (nameSnap.data() as { uid: string }).uid !== user.uid) return { kind: "NICKNAME_TAKEN" };

      const ts = Timestamp.fromDate(now);
      const fields = { isAnonymous: false, nickname, nicknameLower: lower, nicknameChangedAt: null, updatedAt: ts };
      const next: UserDoc = { ...doc, ...fields };

      tx.set(nameRef, { uid: user.uid, createdAt: ts });
      if (userSnap.exists) tx.update(userRef, fields);
      else tx.set(userRef, next);
      const board = leaderboardDocFor(next, now);
      if (board) tx.set(boardRef, board);
      return { kind: "ok", nickname };
    });

    switch (result.kind) {
      case "ok":
        return Response.json({ nickname: result.nickname });
      case "NICKNAME_TAKEN":
        return apiError("NICKNAME_TAKEN", "Nickname ini sudah dipakai. Coba yang lain.");
      case "HAS_OTHER_NICKNAME":
        return apiError("INVALID_REQUEST", "Ganti nickname lewat halaman Profil.");
    }
  } catch (err) {
    logRouteError("POST /api/account/register", err);
    return apiError("INTERNAL", "Terjadi kesalahan di server. Coba lagi sebentar lagi.");
  }
}

export async function POST(req: Request): Promise<Response> {
  return registerAccount(req, new Date());
}
