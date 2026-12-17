"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { buttonClasses } from "@/components/ui/button";
import { hasPlayed, PLAYED_STORAGE_KEY } from "@/lib/play-history";

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === PLAYED_STORAGE_KEY || e.key === null) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

/**
 * "Main sekarang": straight to Lv 1 on a first visit (one screen less before the first reading), to the map once this
 * browser has seen a finished level. The server render points at the map, the safe choice for a returning player.
 */
export function HomePlayLink() {
  const played = useSyncExternalStore(subscribe, hasPlayed, () => true);
  return (
    <Link href={played ? "/main" : "/main/1"} className={buttonClasses("primary", "w-full text-lg sm:w-auto sm:self-start sm:px-10")}>
      Main sekarang
      <ArrowRight aria-hidden="true" className="size-5" />
    </Link>
  );
}
