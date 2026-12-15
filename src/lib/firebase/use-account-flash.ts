"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { takeAccountFlash, type AccountFlash } from "./account-flash";

/**
 * The one-time message an account page left for this page (`setAccountFlash`), read once per visit, and a function
 * that dismisses it.
 */
export function useAccountFlash(): [AccountFlash | null, () => void] {
  const [flash, setFlash] = useState<AccountFlash | null>(null);

  // The message just taken from the store, kept only until the current task ends: Strict Mode's extra cleanup and
  // re-run happen synchronously in the same commit, so the re-run restores it from here; a later show (Activity) finds
  // it gone, so the message appears once.
  const justTaken = useRef<AccountFlash | null>(null);

  // Next keeps a left page in <Activity mode="hidden">: forget the message so it is not shown again on return.
  useLayoutEffect(() => {
    return () => setFlash(null);
  }, []);

  // Effects run again each time the page shows, so a message left by an account page is picked up then.
  useEffect(() => {
    const next = takeAccountFlash() ?? justTaken.current; // sessionStorage: browser only, so read after hydration
    if (!next) return;
    justTaken.current = next;
    queueMicrotask(() => {
      justTaken.current = null;
    });
    setFlash(next);
  }, []);

  const dismiss = useCallback(() => setFlash(null), []);
  return [flash, dismiss];
}
