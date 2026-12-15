"use client";

import { Info, ListOrdered, MapIcon, UserPlus, UserRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/lib/firebase/auth-provider";

export type SiteNavPage = "map" | "leaderboard" | "profile" | "about";

type Item = { key: string; href: string; label: string; Icon: LucideIcon; page?: SiteNavPage };

const TILE =
  "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-card border-(length:--border-width) px-0.5 py-1.5 text-center text-xs leading-tight font-semibold [overflow-wrap:anywhere] text-ink lg:min-h-11 lg:flex-row lg:gap-2 lg:px-3.5 lg:py-2 lg:text-sm";
const CURRENT = "border-surface-border bg-surface shadow-card";
const OTHER = "border-transparent hover:bg-surface/60";

/**
 * The compact navigation between the game's pages (map, leaderboard, profile, about), passed to the HUD as `nav`: a
 * row of tiles under the title on a phone, a row of inline links beside it from `lg` (laptop). A guest gets
 * "Daftar" in the profile slot; until auth is known the slot is held empty so nothing jumps. Reads `useAuth` only,
 * never Firestore. Every item has a text label and a 56 px tall tile; the current page is marked by a raised surface
 * tile and `aria-current`, not by colour alone.
 */
export function SiteNav({ current }: { current: SiteNavPage }) {
  const { ready, isGuest } = useAuth();
  const account: Item | null = !ready
    ? null
    : isGuest
      ? { key: "account", href: "/daftar", label: "Daftar", Icon: UserPlus }
      : { key: "account", href: "/profil", label: "Profil", Icon: UserRound, page: "profile" };
  const items: (Item | null)[] = [
    { key: "map", href: "/main", label: "Peta", Icon: MapIcon, page: "map" },
    { key: "leaderboard", href: "/leaderboard", label: "Leaderboard", Icon: ListOrdered, page: "leaderboard" },
    account,
    { key: "about", href: "/tentang", label: "Tentang", Icon: Info, page: "about" },
  ];

  return (
    <nav aria-label="Navigasi utama" className="px-2 lg:px-0">
      {/* The longest label ("Leaderboard") gets a wider column, so it stays on one line at 360 px in every theme. */}
      <ul className="grid grid-cols-[1fr_1.45fr_1fr_1fr] gap-1 lg:flex">
        {items.map((item, i) =>
          item ? (
            <li key={item.key} className="flex">
              <Link
                href={item.href}
                aria-current={item.page === current ? "page" : undefined}
                className={`${TILE} flex-1 ${item.page === current ? CURRENT : OTHER}`}
              >
                <item.Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={2} />
                {item.label}
              </Link>
            </li>
          ) : (
            <li key={`slot-${i}`} aria-hidden="true" className="min-h-14 lg:min-h-11 lg:w-24" />
          ),
        )}
      </ul>
    </nav>
  );
}
