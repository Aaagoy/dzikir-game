import { Timestamp } from "firebase-admin/firestore";
import { z } from "zod";

import { verifyRequest } from "@/lib/api/auth";
import { apiError, cooldownError, logRouteError } from "@/lib/api/errors";
import { newUserDoc, type UserDoc } from "@/lib/api/user-doc";
import { getAdmin } from "@/lib/firebase/admin";
import { canChange, COOLDOWN_MS } from "@/lib/game/cooldown";

// Node.js runtime is the default; `export const runtime` is not allowed with `cacheComponents` (Next 16).

const AVATAR_PREFIX = "data:image/webp;base64,";
/** Largest decoded avatar, in bytes (ARCHITECTURE §5.1). */
const AVATAR_MAX_BYTES = 80 * 1024;
const AVATAR_MAX_BASE64 = Math.ceil(AVATAR_MAX_BYTES / 3) * 4;
const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

const AvatarBody = z.object({ avatar: z.string().nullable() });

/**
 * Whether `avatar` is a WebP data URL of at most 80 KB: the prefix, strict base64, the decoded size, and the WebP
 * file signature (`RIFF....WEBP`), so a mislabelled PNG or JPEG is refused too.
 */
function isValidAvatar(avatar: string): boolean {
  if (!avatar.startsWith(AVATAR_PREFIX)) return false;
  const base64 = avatar.slice(AVATAR_PREFIX.length);
  if (base64.length === 0 || base64.length > AVATAR_MAX_BASE64 || !BASE64.test(base64)) return false;
  const bytes = Buffer.from(base64, "base64");
  return (
    bytes.length <= AVATAR_MAX_BYTES &&
    bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  );
}

type AvatarResult = { kind: "ok"; nextChangeAt: Date } | { kind: "COOLDOWN"; availableAt: Date };

/**
 * Sets (a WebP data URL) or removes (`null`) a registered player's photo at `now`, at most once per 7 x 24 h counted
 * from `avatarChangedAt`. Removing counts as a change. Sending the current value again changes nothing. The photo is
 * never copied to the leaderboard.
 */
export async function changeAvatar(req: Request, now: Date): Promise<Response> {
  try {
    const user = await verifyRequest(req);
    if (!user) return apiError("UNAUTHENTICATED", "Sesi tidak valid. Muat ulang halaman lalu coba lagi.");
    if (user.isGuest) return apiError("NOT_REGISTERED", "Fitur ini hanya untuk pemain terdaftar.");

    const parsed = AvatarBody.safeParse(await req.json().catch(() => undefined));
    if (!parsed.success) return apiError("INVALID_REQUEST", "Permintaan tidak valid.");
    const { avatar } = parsed.data;
    if (avatar !== null && !isValidAvatar(avatar)) {
      return apiError("AVATAR_INVALID", "Foto harus berformat WebP dan paling besar 80 KB.");
    }

    const { db } = getAdmin();
    const userRef = db.collection("users").doc(user.uid);

    const result = await db.runTransaction(async (tx): Promise<AvatarResult> => {
      const userSnap = await tx.get(userRef);
      const doc = userSnap.exists ? (userSnap.data() as UserDoc) : newUserDoc(false, now);
      const lastChangedAt = doc.avatarChangedAt?.toDate() ?? null;

      if (doc.avatar === avatar) {
        // Nothing to change (a resend after a lost response, or removing a photo that is already gone).
        return { kind: "ok", nextChangeAt: lastChangedAt ? new Date(lastChangedAt.getTime() + COOLDOWN_MS) : now };
      }
      const allowed = canChange(lastChangedAt, now);
      if (!allowed.ok) return { kind: "COOLDOWN", availableAt: allowed.availableAt };

      const ts = Timestamp.fromDate(now);
      const fields = { avatar, avatarChangedAt: ts, updatedAt: ts };
      if (userSnap.exists) tx.update(userRef, fields);
      else tx.set(userRef, { ...doc, ...fields });
      return { kind: "ok", nextChangeAt: new Date(now.getTime() + COOLDOWN_MS) };
    });

    if (result.kind === "COOLDOWN") return cooldownError(result.availableAt);
    return Response.json({ nextChangeAt: result.nextChangeAt.toISOString() });
  } catch (err) {
    logRouteError("POST /api/profile/avatar", err);
    return apiError("INTERNAL", "Terjadi kesalahan di server. Coba lagi sebentar lagi.");
  }
}

export async function POST(req: Request): Promise<Response> {
  return changeAvatar(req, new Date());
}
