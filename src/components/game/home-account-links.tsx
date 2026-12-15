"use client";

import { UserRound } from "lucide-react";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { useAuth } from "@/lib/firebase/auth-provider";

/**
 * The account links in the home page's top bar: "Masuk" and "Daftar" for a guest (every first visitor is one), "Profil"
 * for a registered player. Until the sign-in state is known the space is held empty, so the links appear without
 * pushing anything. Reads `useAuth` only: the home page stays free of Firestore.
 */
export function HomeAccountLinks() {
  const { ready, isGuest } = useAuth();
  if (!ready) return <span aria-hidden="true" className="block h-11 w-44" />;
  if (!isGuest) {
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
