import { ShieldCheck } from "lucide-react";
import type { LevelStep } from "@/content/types";

function howToRead(step: LevelStep): string {
  if (step.segments) return "Tekan Mulai, lalu baca dzikir di atas dengan suara, bagian demi bagian.";
  if (step.repeat === 1) return "Tekan Mulai, lalu baca dzikir di atas dengan suara, satu kali.";
  return `Tekan Mulai, lalu baca dzikir di atas dengan suara, ${step.repeat} kali.`;
}

/**
 * Above "Mulai" before a level starts: what to do (read aloud, how many times, from the step's own data), and, until the
 * site holds the mic permission, what the browser is about to ask and that the voice stays on the device.
 */
export function StartHint({ step, askMic }: { step: LevelStep; askMic: boolean }) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <p className="text-base text-pretty text-ink">{howToRead(step)}</p>
      {askMic && (
        <p className="flex items-start gap-2 text-left text-sm leading-snug text-pretty text-ink-muted">
          <ShieldCheck aria-hidden="true" className="mt-px size-5 shrink-0 text-ink" />
          Browser akan meminta izin mikrofon. Suaramu diolah di perangkat ini dan tidak dikirim ke mana pun.
        </p>
      )}
    </div>
  );
}
