/**
 * A one-time message carried from an account page to the level map (for example "Progres tamu digabung ke akunmu"
 * after signing in merged the guest's progress). Kept in sessionStorage, not in the URL: a link someone shares or
 * bookmarks can never show it, a reload after it was shown does not repeat it, and it never lands in history.
 */

import type { AccountDeps, AccountResult } from "./account";

export type AccountFlash = { kind: "success" | "error" | "info"; message: string };

const KEY = "jariyah:account-flash";

export const MERGED_MESSAGE = "Progres tamu digabung ke akunmu";

// Used only when sessionStorage refuses (blocked storage), so the message still shows on this visit.
let memory: AccountFlash | null = null;

function isFlash(value: unknown): value is AccountFlash {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (v.kind === "success" || v.kind === "error" || v.kind === "info") && typeof v.message === "string";
}

export function setAccountFlash(flash: AccountFlash): void {
  memory = flash;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(flash));
    memory = null;
  } catch {
    // Keep the in-memory copy.
  }
}

/** Returns the waiting message, if any, and forgets it. */
export function takeAccountFlash(): AccountFlash | null {
  let flash = memory;
  memory = null;
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    if (raw !== null) {
      const parsed: unknown = JSON.parse(raw);
      if (isFlash(parsed)) flash = parsed;
    }
  } catch {
    // Unreadable storage or a malformed value: nothing (or only the in-memory copy) to show.
  }
  return flash;
}

/** Where an account page goes after a flow (`account.ts`), and what it carries to the map. */
export type AccountStep =
  | { kind: "go"; href: "/main" | "/lengkapi-profil"; flash?: AccountFlash }
  /** Registered, but the nickname was refused: stay and ask for another one (the account itself exists now). */
  | { kind: "nickname"; message: string }
  /** Nothing changed (still a guest): show the message on the form. */
  | { kind: "stay"; message: string };

/**
 * Maps a flow result to the next step. `signedIn` is whether a registered account is signed in now: an error after
 * signing in (the merge failed) still goes to the map, with the error, because the player is in their account.
 */
export function stepAfterAccount(result: AccountResult, signedIn: boolean): AccountStep {
  switch (result.kind) {
    case "ok":
      return { kind: "go", href: "/main" };
    case "merged":
      return { kind: "go", href: "/main", flash: { kind: "success", message: MERGED_MESSAGE } };
    case "needs-nickname":
      return result.message ? { kind: "nickname", message: result.message } : { kind: "go", href: "/lengkapi-profil" };
    case "error":
      return signedIn
        ? { kind: "go", href: "/main", flash: { kind: "error", message: result.message } }
        : { kind: "stay", message: result.message };
  }
}

/** Whether a registered account (not a guest) is signed in right now. */
export function isSignedInAccount(deps: Pick<AccountDeps, "auth">): boolean {
  try {
    return deps.auth.currentUser?.isAnonymous === false;
  } catch {
    return false; // no Firebase (server render): nobody is signed in here
  }
}
