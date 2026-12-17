"use client";

import { useEffect, useState } from "react";

/**
 * Whether this site already holds the microphone permission. `false` while unknown or where the Permissions API cannot
 * tell (older browsers, tests), so the screen explains the coming prompt rather than skip it. Reads the permission state
 * only: it never asks for the mic.
 */
export function useMicPermissionGranted(): boolean {
  const [granted, setGranted] = useState(false);

  useEffect(() => {
    let status: PermissionStatus | null = null;
    let cancelled = false;
    const update = () => setGranted(status?.state === "granted");
    navigator.permissions
      ?.query({ name: "microphone" as PermissionName })
      .then((s) => {
        if (cancelled) return;
        status = s;
        update();
        s.addEventListener("change", update);
      })
      .catch(() => {}); // "microphone" is not a known name here: keep explaining the prompt
    return () => {
      cancelled = true;
      status?.removeEventListener("change", update);
    };
  }, []);

  return granted;
}
