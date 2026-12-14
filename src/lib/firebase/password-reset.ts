import { sendPasswordResetEmail, type Auth } from "firebase/auth";
import { useMemo } from "react";
import { authErrorCode, authErrorMessage } from "./auth-errors";
import { getFirebase } from "./client";

/**
 * The password reset flow on its own module: it needs Auth only, so /lupa-password never loads `usePlayer` or the
 * Firestore SDK (which `account.ts` pulls in through `useAccountDeps`).
 */

export type ResetResult = { kind: "ok"; message: string } | { kind: "error"; message: string };

export type ResetDeps = {
  auth: Auth;
  fns: { sendPasswordResetEmail: typeof sendPasswordResetEmail };
};

export const RESET_SENT_MESSAGE = "Kalau email itu terdaftar, tautan reset sudah dikirim.";

/** Errors that say nothing about whether the email has an account; anything else is answered like a success. */
const SHOWN_CODES = new Set([
  "auth/invalid-email",
  "auth/missing-email",
  "auth/network-request-failed",
  "auth/too-many-requests",
]);

/** Sends the password reset email. The answer never says whether the email has an account. */
export async function sendReset(email: string, deps: ResetDeps): Promise<ResetResult> {
  try {
    await deps.fns.sendPasswordResetEmail(deps.auth, email.trim());
  } catch (err) {
    const code = authErrorCode(err);
    if (SHOWN_CODES.has(code)) return { kind: "error", message: authErrorMessage(code) };
  }
  return { kind: "ok", message: RESET_SENT_MESSAGE };
}

/** The real dependencies of `sendReset`: Firebase Auth only. */
export function useResetDeps(): ResetDeps {
  return useMemo<ResetDeps>(
    () => ({
      // A getter: getFirebase() is browser-only and this hook also renders on the server.
      get auth() {
        return getFirebase().auth;
      },
      fns: { sendPasswordResetEmail },
    }),
    [],
  );
}
