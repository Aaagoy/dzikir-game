import { useCallback, useEffect, useMemo, useRef } from "react";
import { apiPost } from "@/lib/api/client";
import { useAuth } from "@/lib/firebase/auth-provider";
import type { PlayerView } from "@/lib/game/player";
import type { ThemePref } from "./resolve";
import { useTheme } from "./theme-provider";

// This module never imports usePlayer or Firestore: ThemePicker (on the static home page) uses the save half only.

// Session-wide (not per mount), so opening another page does not apply the account theme a second time.
// Uids whose account theme is settled on this device:
const settledUids = new Set<string>();
// The last auth uid either hook saw. When the uid changes away from an account (sign-out, account deleted), that
// account is no longer settled, so signing in to it again in this tab applies its theme once more.
let lastSeenUid: string | null = null;
// Uids seen as a guest: when one turns registered (it linked an account), the local choice stays. The account flow
// (`account.ts` afterLink) saves it to the account, so this hook neither applies nor saves anything for that uid.
const guestUids = new Set<string>();

function noteAuthUid(uid: string | null): void {
  if (uid === null || uid === lastSeenUid) return;
  if (lastSeenUid !== null) settledUids.delete(lastSeenUid);
  lastSeenUid = uid;
}

/** How long `onChange` waits for more choices before saving the last one. */
export const SAVE_THEME_DEBOUNCE_MS = 500;

export type SaveAccountTheme = {
  /** Call after `setPref`: saves the choice to a registered player's account, debounced (last wins). Never throws. */
  onChange(pref: ThemePref): void;
};

/**
 * Saves theme choices to the account (`POST /api/profile/settings`) for registered players only. Fire-and-forget: a
 * failed save is ignored because the local choice still holds (ARCHITECTURE §8). A choice still waiting when the
 * component unmounts is saved right away.
 */
export function useSaveAccountTheme(): SaveAccountTheme {
  const { uid, isGuest, getIdToken } = useAuth();
  const pending = useRef<{ theme: ThemePref; timer: ReturnType<typeof setTimeout> } | null>(null);
  const tokenRef = useRef(getIdToken);

  useEffect(() => {
    tokenRef.current = getIdToken;
  }, [getIdToken]);

  useEffect(() => noteAuthUid(uid), [uid]);

  const flush = useCallback(() => {
    const job = pending.current;
    if (!job) return;
    clearTimeout(job.timer);
    pending.current = null;
    tokenRef
      .current()
      .then((token) => apiPost("/api/profile/settings", { theme: job.theme }, token))
      .catch(() => {});
  }, []);

  useEffect(() => flush, [flush]); // unmount: do not drop a choice still waiting

  const onChange = useCallback(
    (theme: ThemePref) => {
      if (!uid || isGuest) return;
      // A choice made before the account's first snapshot must not be undone by it.
      settledUids.add(uid);
      if (pending.current) clearTimeout(pending.current.timer);
      pending.current = { theme, timer: setTimeout(flush, SAVE_THEME_DEBOUNCE_MS) };
    },
    [uid, isGuest, flush],
  );

  return useMemo(() => ({ onChange }), [onChange]);
}

/**
 * Applies the account theme (ARCHITECTURE §8): the first time a registered player's `theme` is read for a uid, the
 * account value wins and is copied to localStorage (`setPref`), once per uid per session (signing out of the account
 * ends its session, so signing in to it again applies its theme once more). A guest's local choice is
 * never overwritten. Takes the `PlayerView` its caller already reads, so it opens no Firestore listener of its own.
 */
export function useApplyAccountTheme(player: PlayerView | null): void {
  const { uid, isGuest } = useAuth();
  const { pref, setPref } = useTheme();

  useEffect(() => {
    noteAuthUid(uid);
    if (!uid) return;
    if (isGuest) {
      guestUids.add(uid);
      return;
    }
    // Wait for a snapshot read as this registered player (the one from before a link still says guest).
    if (!player || player.isGuest || settledUids.has(uid)) return;
    settledUids.add(uid);
    if (guestUids.has(uid)) return; // just linked: the local choice stays and afterLink saved it
    if (player.theme !== pref) setPref(player.theme);
  }, [uid, isGuest, player, pref, setPref]);
}
