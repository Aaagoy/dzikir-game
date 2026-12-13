import { z } from "zod";

import { verifyRequest } from "@/lib/api/auth";
import { apiError, logRouteError } from "@/lib/api/errors";
import { type UserDoc } from "@/lib/api/user-doc";
import { getAdmin } from "@/lib/firebase/admin";

// Node.js runtime is the default; `export const runtime` is not allowed with `cacheComponents` (Next 16).

/** Deleting an account needs a sign-in no older than this. */
const REAUTH_WINDOW_MS = 5 * 60 * 1000;

const DeleteBody = z.object({ confirm: z.literal("HAPUS") });

/**
 * Deletes the caller's account at `now`: `users/{uid}`, its `nicknames/{lower}` and `leaderboard/{uid}` in one
 * transaction, then the Auth user. Needs a sign-in within the last 5 minutes. Safe to repeat after a failure.
 */
export async function deleteAccount(req: Request, now: Date): Promise<Response> {
  try {
    const user = await verifyRequest(req);
    if (!user) return apiError("UNAUTHENTICATED", "Sesi tidak valid. Muat ulang halaman lalu coba lagi.");
    if (user.isGuest) return apiError("NOT_REGISTERED", "Fitur ini hanya untuk pemain terdaftar.");

    const parsed = DeleteBody.safeParse(await req.json().catch(() => undefined));
    if (!parsed.success) return apiError("INVALID_REQUEST", "Permintaan tidak valid.");
    if (now.getTime() - user.authTime.getTime() > REAUTH_WINDOW_MS) {
      return apiError("REAUTH_REQUIRED", "Masuk ulang dulu sebelum menghapus akun.");
    }

    const { db, auth } = getAdmin();
    const userRef = db.collection("users").doc(user.uid);

    await db.runTransaction(async (tx) => {
      const userSnap = await tx.get(userRef);
      const lower = userSnap.exists ? (userSnap.data() as UserDoc).nicknameLower : null;
      const nameRef = lower ? db.collection("nicknames").doc(lower) : null;
      const nameSnap = nameRef ? await tx.get(nameRef) : null;

      tx.delete(userRef);
      // Only free the nickname if it is still this player's.
      if (nameRef && nameSnap?.exists && (nameSnap.data() as { uid: string }).uid === user.uid) tx.delete(nameRef);
      tx.delete(db.collection("leaderboard").doc(user.uid));
    });

    // Outside the transaction: if this fails the route answers INTERNAL and the client can simply try again. A user
    // already gone (the first response was lost) counts as deleted.
    await auth.deleteUser(user.uid).catch((err: unknown) => {
      if ((err as { code?: unknown }).code !== "auth/user-not-found") throw err;
    });
    return Response.json({ deleted: true });
  } catch (err) {
    logRouteError("POST /api/account/delete", err);
    return apiError("INTERNAL", "Terjadi kesalahan di server. Coba lagi sebentar lagi.");
  }
}

export async function POST(req: Request): Promise<Response> {
  return deleteAccount(req, new Date());
}
