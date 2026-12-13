import "server-only";

import { getAdmin } from "@/lib/firebase/admin";

function isAuthError(err: unknown): boolean {
  const code = typeof err === "object" && err !== null ? (err as { code?: unknown }).code : undefined;
  return typeof code === "string" && code.startsWith("auth/");
}

export type VerifiedUser = {
  uid: string;
  isGuest: boolean;
  /** When the player last signed in (the token's `auth_time`), used to require a recent sign-in. */
  authTime: Date;
};

/**
 * Verifies the `Authorization: Bearer <ID token>` header. Returns null for a missing or invalid token: any `auth/*`
 * error, which includes a token that cannot be checked because Google's public key server is unreachable
 * (firebase-admin reports that as `auth/argument-error`). Anything else is rethrown, so the route answers INTERNAL:
 * in practice an admin SDK initialisation or credential error, or the guard that refuses emulator hosts in
 * production.
 */
export async function verifyRequest(req: Request): Promise<VerifiedUser | null> {
  const match = /^Bearer (\S+)$/.exec(req.headers.get("authorization") ?? "");
  if (!match) return null;
  try {
    const decoded = await getAdmin().auth.verifyIdToken(match[1]);
    return {
      uid: decoded.uid,
      isGuest: decoded.firebase.sign_in_provider === "anonymous",
      authTime: new Date(decoded.auth_time * 1000),
    };
  } catch (err) {
    if (isAuthError(err)) return null;
    throw err;
  }
}
