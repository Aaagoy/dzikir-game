"use client";

import { UserRound } from "lucide-react";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { useAuth } from "@/lib/firebase/auth-provider";

/**
 * The account links in the home page's top bar: "Masuk" and "Daftar" for a guest, "Profil" for a registered player.
 * They show at once: a first visit waits on a network round trip for its guest sign-in, so the guest links (what most
 * visitors need) stand until a registered player is known. Reads `useAuth` only: the home page stays free of Firestore.
 */
export function HomeAccountLinks() {
  const { ready, isGuest } = useAuth();
  if (ready && !isGuest) {
    return (
      <Link href="/profil" className={buttonClasses("secondary", "px-4")}>
        <UserRound aria-hidden="true" className="size-5" />
        Profil
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-1 sm:gap-2">
      <Link href="/masuk" className={buttonClasses("ghost", "px-4")}>
        Masuk
      </Link>
      <Link href="/daftar" className={buttonClasses("secondary", "px-4")}>
        Daftar
      </Link>
    </div>
  );
}
