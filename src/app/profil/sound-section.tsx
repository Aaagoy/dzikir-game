"use client";

import { useId } from "react";
import { useFinishSound } from "@/lib/sound/finish-chime";
import { SWITCH_INPUT } from "./profile-parts";

/**
 * "Suara finis": the same switch as on the finish screen. Saved in this browser only (`jariyah:sound`), not in the
 * account, so it takes effect at once and needs no save.
 */
export function SoundSection() {
  const { enabled, setEnabled } = useFinishSound();
  const labelId = useId();
  const hintId = useId();
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
      <span className="flex flex-col gap-0.5">
        <span id={labelId} className="text-base font-semibold">
          Suara finis
        </span>
        <span id={hintId} className="text-sm leading-snug text-ink-muted">
          Dua nada lembut saat level selesai, setelah mikrofon mati. Tersimpan di browser ini saja.
        </span>
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-labelledby={labelId}
        aria-describedby={hintId}
        checked={enabled}
        onChange={(e) => setEnabled(e.target.checked)}
        className={SWITCH_INPUT}
      />
    </label>
  );
}
