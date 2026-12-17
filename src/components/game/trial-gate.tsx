import { Lock } from "lucide-react";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type TrialGateProps = { variant: "after-level-3" | "trial-done" | "locked" };

const HEADINGS: Record<TrialGateProps["variant"], string> = {
  "after-level-3": "Tiga level percobaan sudah selesai",
  "trial-done": "Tiga level percobaan sudah selesai",
  locked: "Level ini untuk pemain terdaftar",
};

/**
 * Invitation to register (always /daftar): after the last trial level, on top of the map once the trial is done, or
 * when a guest opens a level past the trial.
 * A player who already has an account can sign in instead, which merges this device's guest progress.
 */
export function TrialGate({ variant }: TrialGateProps) {
  return (
    <Card className="flex flex-col gap-4">
      <h2 className="flex items-center gap-2 text-lg font-bold text-balance theme-arcade:font-pixel theme-arcade:text-base">
        <Lock aria-hidden="true" className="size-5 shrink-0" />
        {HEADINGS[variant]}
      </h2>
      <p className="text-base">Daftar untuk lanjut. Progres kamu ikut tersimpan.</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/daftar" className={buttonClasses("primary", "flex-1")}>
          Daftar
        </Link>
        {variant === "after-level-3" && (
          <Link href="/main" className={buttonClasses("ghost")}>
            Nanti saja
          </Link>
        )}
      </div>
      <Link
        href="/masuk"
        className="inline-flex min-h-11 items-center self-start rounded-control text-sm font-semibold text-ink underline decoration-1 underline-offset-4 hover:decoration-2"
      >
        Sudah punya akun? Masuk
      </Link>
    </Card>
  );
}
