import {
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  updatePassword,
  type Auth,
  type AuthCredential,
  type User,
  type UserCredential,
} from "firebase/auth";
import { useMemo } from "react";
import { apiPost } from "@/lib/api/client";
import type { ThemePref } from "@/lib/theme/resolve";
import { useTheme } from "@/lib/theme/theme-provider";
import { authErrorCode, authErrorMessage } from "./auth-errors";
import { useAuth } from "./auth-provider";
import { getFirebase } from "./client";
import { usePlayer } from "./use-player";

/**
 * Client account flows (ARCHITECTURE §6.3, §6.4). Every function takes its dependencies, so it can be tested without
 * Firebase, and returns a result union instead of throwing.
 */

/** The `firebase/auth` functions the flows use. */
export type AuthFns = {
  EmailAuthProvider: Pick<typeof EmailAuthProvider, "credential">;
  GoogleAuthProvider: (new () => GoogleAuthProvider) & Pick<typeof GoogleAuthProvider, "credentialFromError">;
  linkWithCredential: typeof linkWithCredential;
  linkWithPopup: typeof linkWithPopup;
  signInWithEmailAndPassword: typeof signInWithEmailAndPassword;
  signInWithCredential: typeof signInWithCredential;
  signInWithPopup: typeof signInWithPopup;
  reauthenticateWithCredential: typeof reauthenticateWithCredential;
  reauthenticateWithPopup: typeof reauthenticateWithPopup;
  updatePassword: typeof updatePassword;
  sendPasswordResetEmail: typeof sendPasswordResetEmail;
};

export const firebaseAuthFns: AuthFns = {
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  signInWithEmailAndPassword,
  signInWithCredential,
  signInWithPopup,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  updatePassword,
  sendPasswordResetEmail,
};

export type AccountDeps = {
  /** The Firebase Auth instance; `currentUser` is always read fresh from it. */
  auth: Auth;
  fns: AuthFns;
  apiPost: typeof apiPost;
  /** `useAuth().refresh`: publishes the linked user so `isGuest` turns false. */
  refresh(): Promise<void>;
  /** `useAuth().signOutToGuest`. */
  signOutToGuest(): Promise<void>;
  /**
   * The current guest's completed level ids (`usePlayer().player.completedIds`), or null while not known yet. A guest
   * with progress (or unknown progress, to be safe) has it merged when signing in to an existing account.
   */
  guestCompletedIds: readonly number[] | null;
  /** The local theme choice; saved to the account right after a guest links, so it carries over (PRD §4.3). */
  localTheme?: ThemePref;
};

export type AccountResult =
  | { kind: "ok" }
  /** Registered, but the nickname is not set yet (taken, invalid, or the request failed): go to "Lengkapi profil". */
  | { kind: "needs-nickname"; message?: string }
  /** Signed in to an existing account and the guest's progress was merged: show "Progres tamu digabung ke akunmu". */
  | { kind: "merged" }
  | { kind: "error"; message: string };

export type SimpleResult = { kind: "ok" } | { kind: "error"; message: string };

// The reset flow lives in ./password-reset (Auth only, no Firestore); re-exported here for the account API.
export { sendReset, type ResetResult } from "./password-reset";

export const MIN_PASSWORD_LENGTH = 8;

const MSG = {
  passwordTooShort: "Password minimal 8 karakter.",
  newPasswordTooShort: "Password baru minimal 8 karakter.",
  emailTaken: "Email ini sudah terdaftar. Masuk dengan password akun itu.",
  wrongOldPassword: "Password lama salah.",
  wrongPassword: "Password salah.",
  notConnected: "Belum tersambung. Muat ulang halaman lalu coba lagi.",
  notSignedIn: "Kamu belum masuk.",
  alreadyRegistered: "Akunmu sudah terdaftar.",
  mergeFailed: "Kamu sudah masuk, tapi progres tamu belum berhasil digabung.",
} as const;

/** Merge errors where the ticket may still be unused: the network or the server failed. */
const RETRYABLE_MERGE_ERRORS = new Set(["NETWORK", "INTERNAL"]);

const ALREADY_IN_USE = new Set(["auth/email-already-in-use", "auth/credential-already-in-use"]);
const BAD_PASSWORD = new Set([
  "auth/wrong-password",
  "auth/invalid-credential",
  "auth/invalid-login-credentials",
  "auth/user-not-found",
  "auth/user-mismatch",
]);

const fail = (message: string): { kind: "error"; message: string } => ({ kind: "error", message });
const authFail = (err: unknown) => fail(authErrorMessage(authErrorCode(err)));

function isGuest(user: User | null): user is User {
  return user !== null && user.isAnonymous;
}

function hasGuestProgress(deps: Pick<AccountDeps, "guestCompletedIds">): boolean {
  return deps.guestCompletedIds === null || deps.guestCompletedIds.length > 0;
}

/**
 * Signs in to an existing account, merging the guest's progress when it has some (ARCHITECTURE §6.3 "Jalur gabung").
 * The ticket is requested while still signed in as the guest; if that fails nothing else happens, so the guest keeps
 * its progress. If the merge fails after signing in, the player stays signed in and gets the error.
 */
async function signInAndMerge(
  signIn: () => Promise<UserCredential>,
  deps: AccountDeps,
  signInFailed: (err: unknown) => { kind: "error"; message: string } = authFail,
): Promise<AccountResult> {
  const guest = deps.auth.currentUser;
  if (!isGuest(guest) || !hasGuestProgress(deps)) {
    try {
      await signIn();
    } catch (err) {
      return signInFailed(err);
    }
    return { kind: "ok" };
  }

  let guestToken: string;
  try {
    guestToken = await guest.getIdToken();
  } catch (err) {
    return authFail(err);
  }
  const ticket = await deps.apiPost<{ ticketId: string }>("/api/account/merge-ticket", {}, guestToken);
  if (!ticket.ok) return fail(ticket.error.message);

  let credential: UserCredential;
  try {
    credential = await signIn();
  } catch (err) {
    return signInFailed(err);
  }

  // Signed in from here on: a failure is reported as such, never by signing the player back out.
  let token: string;
  try {
    token = await credential.user.getIdToken();
  } catch {
    return fail(MSG.mergeFailed);
  }
  const merge = () => deps.apiPost("/api/account/merge", { ticketId: ticket.data.ticketId }, token);
  const merged = await merge();
  if (merged.ok) return { kind: "merged" };
  if (!RETRYABLE_MERGE_ERRORS.has(merged.error.code)) return fail(MSG.mergeFailed);
  // The ticket only works once and only for this guest, so a lost response is retried once with the same ticket.
  const retried = await merge();
  if (retried.ok) return { kind: "merged" };
  // An unusable ticket right after a lost answer means the first attempt went through and used it.
  return retried.error.code === "MERGE_TICKET_INVALID" ? { kind: "merged" } : fail(MSG.mergeFailed);
}

/** After a guest was linked (same uid): publish it, save the local theme, then register the nickname if given. */
async function afterLink(nickname: string | null, deps: AccountDeps): Promise<AccountResult> {
  try {
    await deps.refresh();
  } catch {
    // The link itself succeeded; the token below is fetched fresh anyway.
  }
  const user = deps.auth.currentUser;
  let token: string;
  try {
    if (!user) throw new Error("No user after link");
    token = await user.getIdToken();
  } catch {
    return { kind: "needs-nickname" };
  }

  let result: AccountResult = { kind: "needs-nickname" };
  if (nickname !== null) {
    const registered = await deps.apiPost<{ nickname: string }>("/api/account/register", { nickname }, token);
    result = registered.ok ? { kind: "ok" } : { kind: "needs-nickname", message: registered.error.message };
  }
  if (deps.localTheme && deps.localTheme !== "auto") {
    // A guest's theme lives only on this device and the account doc still has the default (ARCHITECTURE §8). A failed
    // save is ignored: the local choice still holds.
    await deps.apiPost("/api/profile/settings", { theme: deps.localTheme }, token);
  }
  return result;
}

/** Links a Google account to the guest; an account that already exists is signed in to (merging guest progress). */
async function linkGoogle(nickname: string | null, deps: AccountDeps): Promise<AccountResult> {
  const guest = deps.auth.currentUser;
  if (!isGuest(guest)) {
    try {
      await deps.fns.signInWithPopup(deps.auth, new deps.fns.GoogleAuthProvider());
    } catch (err) {
      return authFail(err);
    }
    return { kind: "ok" };
  }

  try {
    // The popup opens first, straight from the tap, so browsers do not block it.
    await deps.fns.linkWithPopup(guest, new deps.fns.GoogleAuthProvider());
  } catch (err) {
    if (!ALREADY_IN_USE.has(authErrorCode(err))) return authFail(err);
    const credential: AuthCredential | null = deps.fns.GoogleAuthProvider.credentialFromError(
      err as Parameters<typeof GoogleAuthProvider.credentialFromError>[0],
    );
    if (!credential) return authFail(err);
    return signInAndMerge(() => deps.fns.signInWithCredential(deps.auth, credential), deps);
  }
  return afterLink(nickname, deps);
}

/**
 * Registers the guest with email + password (PRD §4.4): link (same uid, so all progress stays), refresh, then
 * `POST /api/account/register`. An email that already has an account is signed in to with the same password instead,
 * merging the guest's progress if it has some.
 */
export async function registerWithEmail(
  input: { email: string; password: string; nickname: string },
  deps: AccountDeps,
): Promise<AccountResult> {
  const email = input.email.trim();
  if (input.password.length < MIN_PASSWORD_LENGTH) return fail(MSG.passwordTooShort);
  const guest = deps.auth.currentUser;
  if (!guest) return fail(MSG.notConnected);
  if (!guest.isAnonymous) return fail(MSG.alreadyRegistered);

  try {
    await deps.fns.linkWithCredential(guest, deps.fns.EmailAuthProvider.credential(email, input.password));
  } catch (err) {
    if (!ALREADY_IN_USE.has(authErrorCode(err))) return authFail(err);
    return signInAndMerge(() => deps.fns.signInWithEmailAndPassword(deps.auth, email, input.password), deps, (e) =>
      BAD_PASSWORD.has(authErrorCode(e)) ? fail(MSG.emailTaken) : authFail(e),
    );
  }
  return afterLink(input.nickname, deps);
}

/** Registers the guest with Google: `linkWithPopup`; a Google account already in use is signed in to and merged. */
export function registerWithGoogle(input: { nickname: string }, deps: AccountDeps): Promise<AccountResult> {
  return linkGoogle(input.nickname, deps);
}

/** Signs in with email + password; a guest with progress has it merged into the account (ticket → sign in → merge). */
export function signInWithEmail(input: { email: string; password: string }, deps: AccountDeps): Promise<AccountResult> {
  const email = input.email.trim();
  return signInAndMerge(() => deps.fns.signInWithEmailAndPassword(deps.auth, email, input.password), deps);
}

/**
 * Signs in with Google. For a guest this links first: an existing Google account is signed in to (merging progress),
 * and a new one keeps the guest's uid and progress and gives `needs-nickname`.
 */
export function signInWithGoogle(deps: AccountDeps): Promise<AccountResult> {
  return linkGoogle(null, deps);
}

/** Changes the password of an email account: reauthenticate with the old one, then `updatePassword` (§6.4). */
export async function changePassword(
  oldPassword: string,
  newPassword: string,
  deps: Pick<AccountDeps, "auth" | "fns">,
): Promise<SimpleResult> {
  if (newPassword.length < MIN_PASSWORD_LENGTH) return fail(MSG.newPasswordTooShort);
  const user = deps.auth.currentUser;
  if (!user || user.isAnonymous || !user.email) return fail(MSG.notSignedIn);
  try {
    await deps.fns.reauthenticateWithCredential(user, deps.fns.EmailAuthProvider.credential(user.email, oldPassword));
  } catch (err) {
    return BAD_PASSWORD.has(authErrorCode(err)) ? fail(MSG.wrongOldPassword) : authFail(err);
  }
  try {
    await deps.fns.updatePassword(user, newPassword);
  } catch (err) {
    return authFail(err);
  }
  try {
    // The update revokes tokens from sign-ins before it. When the reauth above fell in an earlier second, every later
    // token counts as revoked where revocation is checked (always with the emulator's firebase-admin), so the API
    // would answer UNAUTHENTICATED. A fresh sign-in with the new password moves `auth_time` past that point.
    await deps.fns.reauthenticateWithCredential(user, deps.fns.EmailAuthProvider.credential(user.email, newPassword));
  } catch {
    // The password is changed either way; a later sign-in fixes the session.
  }
  return { kind: "ok" };
}

/**
 * Deletes the account (§6.4): reauthenticate (password, or Google with a popup), `POST /api/account/delete`, then sign
 * out to a new guest. Nothing is deleted and the player stays signed in if any step before the delete fails.
 */
export async function deleteAccount(
  input: { password?: string },
  deps: Pick<AccountDeps, "auth" | "fns" | "apiPost" | "signOutToGuest">,
): Promise<SimpleResult> {
  const user = deps.auth.currentUser;
  if (!user || user.isAnonymous) return fail(MSG.notSignedIn);
  try {
    if (input.password !== undefined) {
      if (!user.email) return fail(MSG.notSignedIn);
      await deps.fns.reauthenticateWithCredential(user, deps.fns.EmailAuthProvider.credential(user.email, input.password));
    } else {
      await deps.fns.reauthenticateWithPopup(user, new deps.fns.GoogleAuthProvider());
    }
  } catch (err) {
    return input.password !== undefined && BAD_PASSWORD.has(authErrorCode(err)) ? fail(MSG.wrongPassword) : authFail(err);
  }

  let token: string;
  try {
    token = await user.getIdToken();
  } catch (err) {
    return authFail(err);
  }
  const deleted = await deps.apiPost<{ deleted: true }>("/api/account/delete", { confirm: "HAPUS" }, token);
  if (!deleted.ok) return fail(deleted.error.message);

  try {
    await deps.signOutToGuest();
  } catch {
    // The account is gone; the provider signs a new guest in when it next needs one.
  }
  return { kind: "ok" };
}

/** The real dependencies for the flows above, from the providers in the tree. */
export function useAccountDeps(): AccountDeps {
  const { refresh, signOutToGuest } = useAuth();
  const { player } = usePlayer();
  const { pref } = useTheme();
  const guestCompletedIds = player?.completedIds ?? null;
  return useMemo<AccountDeps>(
    () => ({
      // A getter: getFirebase() is browser-only and this hook also renders on the server.
      get auth() {
        return getFirebase().auth;
      },
      fns: firebaseAuthFns,
      apiPost,
      refresh,
      signOutToGuest,
      guestCompletedIds,
      localTheme: pref,
    }),
    [refresh, signOutToGuest, guestCompletedIds, pref],
  );
}
