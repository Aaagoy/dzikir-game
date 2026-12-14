"use client";

import { doc, onSnapshot } from "firebase/firestore";
import { useEffect, useState } from "react";
import { toPlayerView, type PlayerView } from "@/lib/game/player";
import { useAuth } from "./auth-provider";
import { getDb } from "./firestore";

type Snapshot = { uid: string; player: PlayerView | null; error: boolean };

export type PlayerState = { player: PlayerView | null; loading: boolean; error: boolean };

/**
 * Live view of `users/{uid}` (read-only). A missing doc confirmed by the server is an empty player (a brand-new guest);
 * a "missing" doc that comes from the offline cache only is still loading, and a failed listener is an error, so an
 * existing player's progress never shows as empty.
 */
export function usePlayer(): PlayerState {
  const { uid, isGuest, ready } = useAuth();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      doc(getDb(), "users", uid),
      // Metadata changes too: when the cache already knows the doc is missing (another listener saw it), the server's
      // confirmation changes only `fromCache`, and without this it would never arrive.
      { includeMetadataChanges: true },
      (snap) => {
        if (!snap.exists() && snap.metadata.fromCache) return; // not known yet: wait for the server
        setSnapshot({ uid, player: toPlayerView(snap.data(), isGuest), error: false });
      },
      () => setSnapshot({ uid, player: null, error: true }),
    );
  }, [uid, isGuest]);

  const current = snapshot && snapshot.uid === uid ? snapshot : null;
  const player = current?.player ?? null;
  const error = current?.error ?? false;
  return { player, loading: !ready || (uid !== null && player === null && !error), error };
}
