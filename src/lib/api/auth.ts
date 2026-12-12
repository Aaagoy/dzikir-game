import "server-only";

import { getAdmin } from "@/lib/firebase/admin";

function isAuthError(err: unknown): boolean {
  const code = typeof err === "object" && err !== null ? (err as { code?: unknown }).code : undefined;
  return typeof code === "string" && code.startsWith("auth/");
}

/**
 * Verifies the `Authorization: Bearer <ID token>` header. Returns null for a missing or invalid token (an `auth/*`
 * error); anything else (for example Google's key server unreachable) is rethrown, so the route answers INTERNAL.
 */
export async function verifyRequest(req: Request): Promise<{ uid: string; isGuest: boolean } | null> {
  const match = /^Bearer (\S+)$/.exec(req.headers.get("authorization") ?? "");
  if (!match) return null;
  try {
    const decoded = await getAdmin().auth.verifyIdToken(match[1]);
    return { uid: decoded.uid, isGuest: decoded.firebase.sign_in_provider === "anonymous" };
  } catch (err) {
    if (isAuthError(err)) return null;
    throw err;
  }
}
