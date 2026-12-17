"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { getLevel } from "@/content/levels";
import type { Level } from "@/content/types";
import Link from "next/link";
import { FunfactCard } from "@/components/game/funfact-card";
import { HUD } from "@/components/game/hud";
import { LevelMap } from "@/components/game/level-map";
import { SiteNav } from "@/components/game/site-nav";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Toast } from "@/components/ui/toast";
import { useAuth } from "@/lib/firebase/auth-provider";
import { useAccountFlash } from "@/lib/firebase/use-account-flash";
import { usePlayer } from "@/lib/firebase/use-player";
import { badgeStreak, streakAtRisk } from "@/lib/game/streak";
import { useApplyAccountTheme } from "@/lib/theme/use-account-theme";
import { markPlayed } from "@/lib/play-history";
import { useTimedOut } from "@/lib/use-timed-out";
import { useWibToday } from "@/lib/time/use-wib-today";

/** After this long on the skeleton (a guest sign-in or a progress read that never answers), offer a reload. */
export const MAP_LOAD_TIMEOUT_MS = 15_000;

/**
 * The level map with the player's streak. The device clock is used only to show the streak status (re-read every
 * 60 s, so it rolls over at 00.00 WIB); the server decides the streak itself.
 */
export function MapScreen() {
  const { uid, ready, isGuest } = useAuth();
  const { player, loading, error } = usePlayer();
  useApplyAccountTheme(player); // a registered player's account theme wins once, right after signing in
  const today = useWibToday();
  const [funfactLevel, setFunfactLevel] = useState<Level | null>(null);
  // A one-time message from an account page ("Progres tamu digabung ke akunmu"), read once per visit to the map.
  const [flash, dismissFlash] = useAccountFlash();

  // Progress from before this browser kept the flag, or from another device: "Main sekarang" leads here from now on.
  const hasProgress = (player?.completedIds.length ?? 0) > 0;
  useEffect(() => {
    if (hasProgress) markPlayed();
  }, [hasProgress]);

  // Next keeps a left page in <Activity mode="hidden">: forget the open funfact so it is not shown again on return.
  useLayoutEffect(() => {
    return () => setFunfactLevel(null);
  }, []);

  const stalled = useTimedOut(!ready || loading, MAP_LOAD_TIMEOUT_MS);
  const streak = player && today ? badgeStreak(player.streak, today) : undefined;
  const atRisk = player && today ? streakAtRisk(player.streak, today) : false;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-app flex-col">
      <HUD title="Peta level" backHref="/" streak={streak} nav={<SiteNav current="map" />} />
      <div className="flex flex-1 flex-col gap-5 px-4 pt-2 pb-10 lg:px-6 lg:pt-4">
        {flash && (
          <Toast kind={flash.kind} onClose={dismissFlash}>
            {flash.message}
          </Toast>
        )}
        {stalled ? (
          <LoadProblem>Peta level belum termuat juga. Muat ulang halaman untuk mencoba lagi.</LoadProblem>
        ) : !ready || loading ? (
          <MapSkeleton />
        ) : uid && error ? (
          <LoadProblem>Tidak bisa memuat progres. Muat ulang halaman. Kalau masih gagal, periksa koneksi internet.</LoadProblem>
        ) : !uid || !player ? (
          <LoadProblem>Tidak bisa masuk sebagai tamu. Muat ulang halaman. Kalau masih gagal, periksa koneksi internet.</LoadProblem>
        ) : (
          <>
            {/* Registered (the snapshot too, not one left from before linking) but no nickname yet. */}
            {!isGuest && !player.isGuest && player.nickname === null && <CompleteProfileCard />}
            {atRisk && (
              <Toast kind="info">{`Main satu level hari ini supaya streak ${player.streak.current} hari kamu tidak putus.`}</Toast>
            )}
            <LevelMap player={player} onOpenFunfact={(id) => setFunfactLevel(getLevel(id) ?? null)} />
          </>
        )}
      </div>
      {funfactLevel && <FunfactDialog level={funfactLevel} onClose={() => setFunfactLevel(null)} />}
    </main>
  );
}

/** Why the map is not there, and the one thing that helps: a reload. */
function LoadProblem({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-3">
      <Toast kind="error">{children}</Toast>
      <Button variant="primary" className="w-full" onClick={() => window.location.reload()}>
        Muat ulang
      </Button>
    </div>
  );
}

function CompleteProfileCard() {
  return (
    <Card highlighted className="flex flex-col gap-3">
      <h2 className="text-lg font-bold text-balance theme-arcade:font-pixel theme-arcade:text-base">Lengkapi profil</h2>
      <p className="text-base">Pilih nickname supaya akunmu bisa tampil di leaderboard.</p>
      <Link href="/lengkapi-profil" className={buttonClasses("primary", "self-start")}>
        Pilih nickname
      </Link>
    </Card>
  );
}

function MapSkeleton() {
  return (
    <div className="grid gap-5 md:grid-cols-2 md:items-start">
      <p role="status" className="px-2 text-sm font-semibold text-ink-muted md:col-span-2">
        Memuat peta level…
      </p>
      {[7, 5].map((rows) => (
        <div
          key={rows}
          aria-hidden="true"
          className="flex flex-col gap-3 rounded-card border-(length:--border-width) border-surface-border bg-surface p-4 shadow-card"
        >
          <span className="h-4 w-40 rounded-control bg-track" />
          {Array.from({ length: rows }, (_, i) => (
            <span key={i} className="flex items-center gap-3 py-1.5">
              <span className="size-11 shrink-0 rounded-control bg-track" />
              <span className="h-3 w-48 max-w-full rounded-control bg-track" />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

/** A completed level's funfact, read again from the map. A native modal <dialog>: Escape and "Tutup" close it. */
function FunfactDialog({ level, onClose }: { level: Level; onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal?.();
    closeRef.current?.focus();
  }, []);

  // Close the modal before Activity hides the page; an open modal left in the top layer would keep the rest inert.
  useLayoutEffect(() => {
    const dialog = ref.current;
    return () => {
      if (dialog?.open) dialog.close?.();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      // A "close" queued by an earlier close() (Strict Mode's extra cleanup) can arrive after showModal() reopened the
      // dialog; only a close that left the dialog closed counts.
      onClose={() => {
        if (!ref.current?.open) onClose();
      }}
      aria-label={`Funfact Lv ${level.id} · ${level.title}`}
      className="m-auto w-[min(30rem,calc(100vw-2rem))] bg-transparent p-0 text-ink"
    >
      <div className="flex flex-col gap-3">
        <FunfactCard level={level} />
        <Button ref={closeRef} variant="secondary" className="self-center" onClick={onClose}>
          Tutup
        </Button>
      </div>
    </dialog>
  );
}
