import { Hourglass } from "lucide-react";
import { Card } from "@/components/ui/card";

function percent(progress: { loaded: number; total: number } | undefined): number {
  if (!progress || progress.total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.floor((progress.loaded / progress.total) * 100)));
}

/**
 * Shown from the first "Mulai" on a device until the recognizer listens: the speech model is not in the browser cache
 * yet, so this load takes a while. No size or data figure (owner's call); the bar follows the model download and is
 * decorative, since the mic indicator already states the progress in text.
 */
export function FirstLoadNotice({ progress }: { progress?: { loaded: number; total: number } }) {
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <Hourglass aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-ink" />
        <div role="status" className="flex flex-col gap-1">
          <p className="text-base font-bold">Mohon bersabar</p>
          <p className="text-sm leading-relaxed text-ink-muted">
            Pertama kali main, pengenal suara perlu dimuat dulu, jadi butuh waktu agak lama. Berikutnya akan jauh lebih
            cepat.
          </p>
        </div>
      </div>
      <span aria-hidden="true" className="block h-2 overflow-hidden rounded-control bg-track">
        <span
          className="block h-full rounded-control bg-track-fill transition-[width] duration-300 ease-out"
          style={{ width: `${percent(progress)}%` }}
        />
      </span>
    </Card>
  );
}
