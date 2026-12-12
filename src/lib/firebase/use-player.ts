"use client";

import { doc, onSnapshot } from "firebase/firestore";
import { useEffect, useState } from "react";
import { toPlayerView, type PlayerView } from "@/lib/game/player";
import { useAuth } from "./auth-provider";
import { getFirebase } from "./client";

type Snapshot = { uid: string; player: PlayerView };

/** Live view of `users/{uid}` (read-only). A missing doc is an empty player, not an error. */
export function usePlayer(): { player: PlayerView | null; loading: boolean } {
  const { uid, isGuest, ready } = useAuth();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);

  useEffect(() => {
    if (!uid) return;
    const { db } = getFirebase();
    return onSnapshot(
      doc(db, "users", uid),
      (snap) => setSnapshot({ uid, player: toPlayerView(snap.data(), isGuest) }),
      () => setSnapshot({ uid, player: toPlayerView(undefined, isGuest) }),
    );
  }, [uid, isGuest]);

  const player = snapshot && snapshot.uid === uid ? snapshot.player : null;
  return { player, loading: !ready || (uid !== null && player === null) };
}
