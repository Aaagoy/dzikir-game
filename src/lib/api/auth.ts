import "server-only";

import { getAdmin } from "@/lib/firebase/admin";

/** Verifies the `Authorization: Bearer <ID token>` header. Returns null for a missing or invalid token. */
export async function verifyRequest(req: Request): Promise<{ uid: string; isGuest: boolean } | null> {
  const match = /^Bearer (\S+)$/.exec(req.headers.get("authorization") ?? "");
  if (!match) return null;
  try {
    const decoded = await getAdmin().auth.verifyIdToken(match[1]);
    return { uid: decoded.uid, isGuest: decoded.firebase.sign_in_provider === "anonymous" };
  } catch {
    return null;
  }
}
