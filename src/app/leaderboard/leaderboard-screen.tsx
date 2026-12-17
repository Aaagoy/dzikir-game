"use client";

import { Info } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useLayoutEffect, useState, type ReactNode } from "react";
import { LeaderboardRow } from "@/components/game/leaderboard-row";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { apiGet } from "@/lib/api/client";
import { useAuth } from "@/lib/firebase/auth-provider";
import { loadLeaderboard } from "@/lib/firebase/leaderboard-query";
import { usePlayer } from "@/lib/firebase/use-player";
import { displayLeaderboard, type BoardRow } from "@/lib/game/leaderboard";
import { useApplyAccountTheme } from "@/lib/theme/use-account-theme";
import { useWibToday } from "@/lib/time/use-wib-today";

type Board = { status: "loading" } | { status: "error" } | { status: "ready"; rows: BoardRow[] };

/** `GET /api/leaderboard/me` (ARCHITECTURE §6.5). */
type MeResponse = { rank: null } | { rank: number; shownStreak: number; totalReadings: number };
type Me = { uid: string } & (
  | { status: "loading" }
  | { status: "ready"; data: MeResponse }
  | { status: "error"; network: boolean }
);

export const STALE_NOTE = "Peringkat diperbarui setiap tengah malam WIB, jadi urutan bisa sedikit berbeda sampai saat itu.";

const TEXT_LINK =
  "inline-flex min-h-11 items-center self-start rounded-control text-sm font-semibold text-ink underline decoration-1 underline-offset-4 hover:decoration-2";

/**
 * /leaderboard (PRD §4.6): the top 50 read straight from Firestore (kept 60 s in memory), re-sorted with the shown
 * streak (0 once broken, by the device's WIB date), plus the player's own position. A registered player outside the
 * top 50 gets a "Posisi kamu" row from the server; a guest, a hidden player, or one without a nickname gets a short
 * note about why they are not listed instead.
 */
export function LeaderboardScreen() {
  const { uid, isGuest, ready, getIdToken } = useAuth();
  const { player } = usePlayer();
  useApplyAccountTheme(player); // the account theme wins once per session, as on the map and the profile
  const today = useWibToday();
  const [attempt, setAttempt] = useState(0);
  const [board, setBoard] = useState<Board>({ status: "loading" });
  const [me, setMe] = useState<Me | null>(null);
  const [meAttempt, setMeAttempt] = useState(0);

  // Next keeps a left page in <Activity mode="hidden">: coming back reads again (from the 60 s cache when fresh), and
  // the old rank is forgotten so it does not flash before the new answer.
  useLayoutEffect(() => {
    return () => {
      setBoard({ status: "loading" });
      setMe(null);
    };
  }, []);

  useEffect(() => {
    let live = true;
    loadLeaderboard().then(
      (rows) => live && setBoard({ status: "ready", rows }),
      () => live && setBoard({ status: "error" }),
    );
    return () => {
      live = false;
    };
  }, [attempt]);

  // The snapshot read as this registered player (the one from before a link still says guest).
  const member = ready && uid && !isGuest && player && !player.isGuest ? player : null;
  const listed = member !== null && member.nickname !== null && !member.hideFromLeaderboard;
  // A player who has just hidden can still be in a read kept from before: leave their own row out at once.
  const unlisted = member !== null && !listed ? uid : null;
  const rows =
    board.status === "ready" && today
      ? displayLeaderboard(
          board.rows.filter((r) => r.uid !== unlisted),
          today,
        )
      : null;
  const inTop = rows !== null && uid !== null && rows.some((r) => r.uid === uid);
  // Rows whose stored streak is already broken (before the midnight cron): the order can still shift a little.
  const stale = rows !== null && rows.some((r) => r.shownStreak < r.currentStreak);
  // Ask the server for the rank only when the player should be listed but is not in the rows read here.
  const meUid = listed && rows !== null && !inTop ? uid : null;

  useEffect(() => {
    if (!meUid) return;
    let live = true;
    getIdToken()
      .then((token) => apiGet<MeResponse>("/api/leaderboard/me", token))
      .then((res) => {
        if (!live) return;
        setMe(
          res.ok
            ? { uid: meUid, status: "ready", data: res.data }
            : { uid: meUid, status: "error", network: res.error.code === "NETWORK" },
        );
      })
      .catch(() => live && setMe({ uid: meUid, status: "error", network: true })); // no token: the sign-in is offline
    return () => {
      live = false;
    };
  }, [meUid, getIdToken, meAttempt]);

  if (board.status === "error") {
    return (
      <Card className="flex flex-col gap-3">
        <p role="alert" className="text-sm leading-snug font-semibold text-danger">
          Tidak bisa memuat leaderboard. Periksa koneksi, lalu coba lagi.
        </p>
        <Button
          variant="secondary"
          className="self-start"
          onClick={() => {
            setBoard({ status: "loading" });
            setAttempt((n) => n + 1);
          }}
        >
          Coba lagi
        </Button>
      </Card>
    );
  }
  if (rows === null) return <BoardSkeleton />;

  // Until this uid's answer arrives (also after a hide and return) the section shows a placeholder.
  const mine: Me | null = meUid ? (me && me.uid === meUid ? me : { uid: meUid, status: "loading" }) : null;

  return (
    <>
      {ready && isGuest && <GuestPrompt />}
      {member && member.nickname === null && (
        <Note>
          <p>Akunmu belum punya nickname, jadi belum tampil di leaderboard.</p>
          <Link href="/lengkapi-profil" className={buttonClasses("secondary", "self-start")}>
            Pilih nickname
          </Link>
        </Note>
      )}
      {member && member.nickname !== null && member.hideFromLeaderboard && (
        <Note>
          <p>Kamu memilih tidak tampil di leaderboard, jadi namamu tidak ada di daftar ini. Streak dan progresmu tetap tersimpan.</p>
          <Link href="/profil" className={TEXT_LINK}>
            Ubah di profil
          </Link>
        </Note>
      )}

      {rows.length === 0 ? (
        <Card className="flex flex-col gap-1">
          <p className="text-base font-bold">Belum ada pemain di leaderboard.</p>
          <p className="text-sm text-ink-muted">Pemain terdaftar yang menyelesaikan level akan tampil di sini.</p>
        </Card>
      ) : (
        <div className="flex flex-col gap-2">
          {stale && <StaleNote />}
          <Card className="p-2">
            <ol aria-label="50 teratas" className="flex flex-col gap-0.5">
              {rows.map((r) => (
                <LeaderboardRow
                  key={r.uid}
                  rank={r.rank}
                  nickname={r.nickname}
                  shownStreak={r.shownStreak}
                  totalReadings={r.totalReadings}
                  variant={r.uid === uid && listed ? "me" : r.rank <= 3 && r.shownStreak > 0 ? "top" : "normal"}
                />
              ))}
            </ol>
          </Card>
        </div>
      )}

      {member && mine && (
        <MyPosition
          me={mine}
          nickname={member.nickname ?? ""}
          stale={stale}
          onRetry={() => {
            setMe({ uid: mine.uid, status: "loading" });
            setMeAttempt((n) => n + 1);
          }}
        />
      )}
    </>
  );
}

type MyPositionProps = { me: Me; nickname: string; stale: boolean; onRetry(): void };

function MyPosition({ me, nickname, stale, onRetry }: MyPositionProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2 id={headingId} className="px-1 pt-2 text-lg font-bold text-ink theme-arcade:font-pixel theme-arcade:text-base">
        Posisi kamu
      </h2>
      {stale && <StaleNote />}
      {me.status === "loading" ? (
        <Card className="p-2">
          <p role="status" className="sr-only">
            Memuat posisimu…
          </p>
          <span aria-hidden="true" className="flex min-h-14 items-center gap-3 px-2 py-2">
            <span className="size-6 shrink-0 rounded-control bg-track" />
            <span className="size-9 shrink-0 rounded-control bg-track" />
            <span className="h-3 w-32 max-w-full flex-1 rounded-control bg-track" />
            <span className="h-4 w-10 shrink-0 rounded-control bg-track" />
          </span>
        </Card>
      ) : me.status === "error" ? (
        <Card className="flex flex-col gap-3 p-4">
          <p className="text-sm text-ink-muted">
            {me.network
              ? "Posisimu belum bisa dimuat. Periksa koneksi, lalu coba lagi."
              : "Posisimu belum bisa ditampilkan."}
          </p>
          <Button variant="secondary" className="self-start" onClick={onRetry}>
            Coba lagi
          </Button>
        </Card>
      ) : me.data.rank !== null ? (
        <Card highlighted className="p-2">
          <ol>
            <LeaderboardRow
              rank={me.data.rank}
              nickname={nickname}
              shownStreak={me.data.shownStreak}
              totalReadings={me.data.totalReadings}
              variant="me"
            />
          </ol>
        </Card>
      ) : (
        <Card className="p-4">
          <p className="text-sm text-ink-muted">Posisimu belum tersedia. Coba lagi sebentar lagi.</p>
        </Card>
      )}
    </section>
  );
}

function GuestPrompt() {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <Card className="flex flex-col gap-3">
        <h2 id={headingId} className="text-lg leading-snug font-bold text-balance theme-arcade:font-pixel theme-arcade:text-base">
          Daftar supaya bisa masuk leaderboard
        </h2>
        <p className="text-sm leading-relaxed text-ink-muted">
          Progres kamu ikut tersimpan. Di leaderboard hanya nickname yang tampil.
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link href="/daftar" className={buttonClasses("primary")}>
            Daftar
          </Link>
          <Link href="/masuk" className={TEXT_LINK}>
            Sudah punya akun? Masuk
          </Link>
        </div>
      </Card>
    </section>
  );
}

/** Shown while some stored streak is already broken: ranks settle when the cron runs (ARCHITECTURE §6.5). */
function StaleNote() {
  return <p className="px-1 text-xs leading-relaxed text-ink">{STALE_NOTE}</p>;
}

/** A neutral note on a surface: why the player is not on the board, and what they can do about it. */
function Note({ children }: { children: ReactNode }) {
  return (
    <Card className="flex items-start gap-3 p-4">
      <Info aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-ink-muted" />
      <div className="flex min-w-0 flex-1 flex-col gap-2 text-sm leading-relaxed">{children}</div>
    </Card>
  );
}

function BoardSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <p role="status" className="px-1 text-sm font-semibold text-ink">
        Memuat leaderboard…
      </p>
      <div
        aria-hidden="true"
        className="flex flex-col gap-0.5 rounded-card border-(length:--border-width) border-surface-border bg-surface p-2 shadow-card"
      >
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className="flex min-h-14 items-center gap-3 px-2 py-2">
            <span className="size-6 shrink-0 rounded-control bg-track" />
            <span className="size-9 shrink-0 rounded-control bg-track" />
            <span className="h-3 w-32 max-w-full flex-1 rounded-control bg-track" />
            <span className="h-4 w-10 shrink-0 rounded-control bg-track" />
          </span>
        ))}
      </div>
    </div>
  );
}
