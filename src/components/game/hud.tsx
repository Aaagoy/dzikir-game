import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { StreakBadge } from "./streak-badge";

type HUDProps = { title: string; backHref: string; streak?: number };

/** Top bar: back link, title, and the streak when given. */
export function HUD({ title, backHref, streak }: HUDProps) {
  return (
    <header className="flex min-h-14 items-center gap-2 px-2 py-2">
      <Link
        href={backHref}
        aria-label="Kembali"
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-control text-ink hover:bg-surface/60"
      >
        <ArrowLeft aria-hidden="true" className="size-6" />
      </Link>
      <h1 className="line-clamp-2 min-w-0 flex-1 text-base leading-snug font-bold text-ink theme-arcade:font-pixel theme-arcade:text-sm">
        {title}
      </h1>
      {streak !== undefined && <StreakBadge value={streak} />}
    </header>
  );
}
