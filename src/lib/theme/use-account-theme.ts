import { useCallback, useEffect, useMemo } from "react";
import { apiPost } from "@/lib/api/client";
import { useAuth } from "@/lib/firebase/auth-provider";
import { usePlayer } from "@/lib/firebase/use-player";
import type { ThemePref } from "./resolve";
import { useTheme } from "./theme-provider";

// Session-wide (not per mount), so opening another page does not apply the account theme a second time.
// Uids whose account theme has been settled on this device:
const settledUids = new Set<string>();
// Uids seen as a guest: if one turns registered (the guest linked an account), the local choice carries over.
const guestUids = new Set<string>();

export type AccountTheme = {
  /** Call after `setPref`: saves the choice to the account of a registered player. Never throws. */
  onChange(pref: ThemePref): void;
};

/**
 * Keeps the theme in step with the account (ARCHITECTURE §8, PRD §4.8):
 * - when a registered player's `theme` is first read for that uid, the account value wins and is copied to
 *   localStorage (`setPref`), once per uid;
 * - a guest's local choice is never overwritten; when that guest links an account (same uid), the local choice is
 *   saved to the account instead, since the new account doc still has the default;
 * - `onChange` saves a new choice for registered players, fire-and-forget: a failed save is ignored because the local
 *   choice still holds.
 */
export function useAccountTheme(): AccountTheme {
  const { uid, isGuest, getIdToken } = useAuth();
  const { player } = usePlayer();
  const { pref, setPref } = useTheme();

  const save = useCallback(
    (theme: ThemePref) => {
      getIdToken()
        .then((token) => apiPost("/api/profile/settings", { theme }, token))
        .catch(() => {});
    },
    [getIdToken],
  );

  useEffect(() => {
    if (!uid) return;
    if (isGuest) {
      guestUids.add(uid);
      return;
    }
    // Wait for a snapshot read as this registered player (the one before a link still says guest).
    if (!player || player.isGuest || settledUids.has(uid)) return;
    settledUids.add(uid);
    if (guestUids.has(uid)) {
      if (player.theme !== pref) save(pref);
      return;
    }
    if (player.theme !== pref) setPref(player.theme);
  }, [uid, isGuest, player, pref, setPref, save]);

  const onChange = useCallback(
    (next: ThemePref) => {
      if (!uid || isGuest) return;
      // A choice made before the first snapshot must not be undone by it.
      settledUids.add(uid);
      save(next);
    },
    [uid, isGuest, save],
  );

  return useMemo(() => ({ onChange }), [onChange]);
}
