"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { getLevel } from "@/content/levels";
import type { Level } from "@/content/types";
import { FunfactCard } from "@/components/game/funfact-card";
import { HUD } from "@/components/game/hud";
import { LevelMap } from "@/components/game/level-map";
import { Button } from "@/components/ui/button";
import { Toast } from "@/components/ui/toast";
import { useAuth } from "@/lib/firebase/auth-provider";
import { usePlayer } from "@/lib/firebase/use-player";
import { displayStreak, streakAtRisk } from "@/lib/game/streak";
import { useApplyAccountTheme } from "@/lib/theme/use-account-theme";
import { useWibToday } from "@/lib/time/use-wib-today";

/**
 * The level map with the player's streak. The device clock is used only to show the streak status (re-read every
 * 60 s, so it rolls over at 00.00 WIB); the server decides the streak itself.
 */
export function MapScreen() {
  const { uid, ready } = useAuth();
  const { player, loading, error } = usePlayer();
  useApplyAccountTheme(player); // a registered player's account theme wins once, right after signing in
  const today = useWibToday();
  const [funfactLevel, setFunfactLevel] = useState<Level | null>(null);

  // Next keeps a left page in <Activity mode="hidden">: forget the open funfact so it is closed on return.
  useLayoutEffect(() => {
    return () => setFunfactLevel(null);
  }, []);

  const streak = player && today ? displayStreak(player.streak, today) : undefined;
  const atRisk = player && today ? streakAtRisk(player.streak, today) : false;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col">
      <HUD title="Peta level" backHref="/" streak={streak} />
      <div className="flex flex-1 flex-col gap-5 px-4 pt-2 pb-10">
        {!ready || loading ? (
          <MapSkeleton />
        ) : uid && error ? (
          <Toast kind="error">Tidak bisa memuat progres. Periksa koneksi, lalu muat ulang.</Toast>
        ) : !uid || !player ? (
          <Toast kind="error">Tidak bisa masuk sebagai tamu. Periksa koneksi internet, lalu muat ulang halaman.</Toast>
        ) : (
          <>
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

function MapSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <p role="status" className="px-2 text-sm font-semibold text-ink-muted">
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
