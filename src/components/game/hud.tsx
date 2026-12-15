import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { StreakBadge } from "./streak-badge";

type HUDProps = { title: string; backHref: string; streak?: number; nav?: ReactNode };

/**
 * Top bar: back link, title, the streak when given, and an optional `nav` (SiteNav). On a phone the nav is a second
 * row under the title; from `lg` (laptop) it sits on the same row, between the title and the streak.
 */
export function HUD({ title, backHref, streak, nav }: HUDProps) {
  return (
    <header className="flex min-h-14 flex-wrap items-center gap-x-2 px-2 py-2 lg:flex-nowrap lg:gap-x-4 lg:px-4 lg:py-3">
      <Link
        href={backHref}
        aria-label="Kembali"
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-control text-ink hover:bg-surface/60"
      >
        <ArrowLeft aria-hidden="true" className="size-6" />
      </Link>
      <h1 className="line-clamp-2 min-w-0 flex-1 text-base leading-snug font-bold text-ink theme-arcade:font-pixel theme-arcade:text-sm lg:text-xl theme-arcade:lg:text-base">
        {title}
      </h1>
      {nav && <div className="order-last mt-2 basis-full lg:order-none lg:mt-0 lg:basis-auto">{nav}</div>}
      {streak !== undefined && <StreakBadge value={streak} />}
    </header>
  );
}
