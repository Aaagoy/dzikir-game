"use client";

import { useEffect, useState } from "react";

/** True once `active` has stayed true for `ms` without a break; false again as soon as `active` turns false. */
export function useTimedOut(active: boolean, ms: number): boolean {
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setTimedOut(true), ms);
    return () => {
      clearTimeout(timer);
      setTimedOut(false);
    };
  }, [active, ms]);

  return active && timedOut;
}
