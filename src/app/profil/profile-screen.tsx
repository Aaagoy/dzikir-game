"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useState } from "react";
import { ThemePicker } from "@/components/game/theme-picker";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Toast } from "@/components/ui/toast";
import { LEVELS } from "@/content/levels";
import { setAccountFlash } from "@/lib/firebase/account-flash";
import { useAuth } from "@/lib/firebase/auth-provider";
import { clearLeaderboardCache } from "@/lib/firebase/leaderboard-cache";
import { usePlayer } from "@/lib/firebase/use-player";
import type { PlayerView } from "@/lib/game/player";
import { displayStreak } from "@/lib/game/streak";
import { useApplyAccountTheme } from "@/lib/theme/use-account-theme";
import { useNowMinute } from "@/lib/time/use-now-minute";
import { useWibToday } from "@/lib/time/use-wib-today";
import { DeleteAccountDialog } from "./delete-account-dialog";
import { NicknameSection } from "./nickname-section";
import { PasswordSection } from "./password-section";
import { PhotoSection } from "./photo-section";
import { Divider, SectionError, SectionHeading, SWITCH_INPUT } from "./profile-parts";
import { SoundSection } from "./sound-section";
import { useProfilePost } from "./use-profile-post";

export const DELETED_MESSAGE = "Akunmu sudah dihapus.";
const SIGN_OUT_FAILED = "Tidak bisa keluar. Periksa koneksi, lalu coba lagi.";

/** Why the page is going away: the sign-out to a new guest that follows must not count as a guest visit. */
type Leaving = "sign-out" | "delete" | null;

/**
 * /profil (PRD §4.7): photo, nickname, stats, leaderboard visibility, theme, finish sound, password, sign-out, and
 * account deletion.
 * A guest has no profile and is sent to /daftar (replace, so Back does not return here).
 */
export function ProfileScreen() {
  const router = useRouter();
  const { ready, isGuest, providers, email, signOutToGuest } = useAuth();
  const { player, error } = usePlayer();
  useApplyAccountTheme(player); // the account theme wins once per session, as on the map
  const [leaving, setLeaving] = useState<Leaving>(null);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  // Next keeps a left page in <Activity mode="hidden">: coming back starts over, so the guest redirect applies again.
  useLayoutEffect(() => {
    return () => setLeaving(null);
  }, []);

  useEffect(() => {
    if (ready && isGuest && leaving === null) router.replace("/daftar");
  }, [ready, isGuest, leaving, router]);

  async function signOut() {
    setLeaving("sign-out");
    setSignOutError(null);
    try {
      // Rejects only when signing out itself failed (a failed new-guest sign-in afterwards is retried later), so the
      // player is still signed in here: stay on the profile and say so.
      await signOutToGuest();
    } catch {
      setLeaving(null);
      setSignOutError(SIGN_OUT_FAILED);
      return;
    }
    router.push("/");
  }

  let body;
  if (leaving !== null && (isGuest || !player || player.isGuest)) {
    body = <Status>{leaving === "delete" ? "Menghapus akun…" : "Keluar dari akun…"}</Status>;
  } else if (ready && isGuest) {
    body = <Status>Profil hanya untuk pemain terdaftar. Membuka halaman daftar…</Status>;
  } else if (error) {
    body = (
      <Card className={NARROW}>
        <SectionError>Tidak bisa memuat profil. Periksa koneksi, lalu muat ulang.</SectionError>
      </Card>
    );
  } else if (!ready || !player || player.isGuest) {
    // The snapshot from before a link still says guest: wait for the registered one.
    body = <Status>Memuat profil…</Status>;
  } else {
    body = (
      <ProfileContent
        player={player}
        email={email}
        usesPassword={providers.includes("password")}
        signingOut={leaving === "sign-out"}
        signOutError={signOutError}
        onSignOut={signOut}
        onDismissSignOutError={() => setSignOutError(null)}
        onDeleteStart={() => setLeaving("delete")}
        onDeleteFailed={() => setLeaving(null)}
        onDeleted={() => {
          setAccountFlash({ kind: "info", message: DELETED_MESSAGE });
          router.push("/");
        }}
      />
    );
  }

  return body;
}

/** The page is app-wide on a laptop (two columns of settings); a lone status card keeps the phone width. */
const NARROW = "w-full max-w-phone self-center";

function Status({ children }: { children: string }) {
  return (
    <Card className={NARROW}>
      <p role="status" className="text-sm font-semibold text-ink-muted">
        {children}
      </p>
    </Card>
  );
}

type ProfileContentProps = {
  player: PlayerView;
  email: string | null;
  usesPassword: boolean;
  signingOut: boolean;
  signOutError: string | null;
  onSignOut(): void;
  onDismissSignOutError(): void;
  onDeleteStart(): void;
  onDeleteFailed(): void;
  onDeleted(): void;
};

function ProfileContent({
  player,
  email,
  usesPassword,
  signingOut,
  signOutError,
  onSignOut,
  onDismissSignOutError,
  onDeleteStart,
  onDeleteFailed,
  onDeleted,
}: ProfileContentProps) {
  const now = useNowMinute();
  const [deleting, setDeleting] = useState(false);
  const themeHeadingId = useId();

  return (
    // Two columns from `lg`: who you are and your standing on the left, settings and the account on the right. The DOM
    // order is the same as the one column on a phone.
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
      <div className="flex flex-col gap-4">
        <Card className="flex flex-col gap-5">
          <div className="flex items-center gap-4">
            <Avatar nickname={player.nickname} src={player.avatar} size={80} />
            <div className="flex min-w-0 flex-col gap-0.5">
              <h2 className="text-xl leading-snug font-bold break-words theme-arcade:font-pixel theme-arcade:text-lg">
                {player.nickname ?? "Belum ada nickname"}
              </h2>
              {email && <p className="text-sm break-all text-ink-muted">{email}</p>}
            </div>
          </div>
          <Divider />
          <PhotoSection hasPhoto={player.avatar !== null} changedAt={player.avatarChangedAt} now={now} />
          <Divider />
          <NicknameSection nickname={player.nickname} changedAt={player.nicknameChangedAt} now={now} />
        </Card>

        <Stats player={player} />

        <Card className="flex flex-col gap-4">
          <SectionHeading>Leaderboard</SectionHeading>
          <HideFromLeaderboard hidden={player.hideFromLeaderboard} />
        </Card>
      </div>

      <div className="flex flex-col gap-4">
        <section aria-labelledby={themeHeadingId} className="flex flex-col gap-3 pt-2">
          <div className="flex flex-col gap-1 px-1">
            <h2
              id={themeHeadingId}
              className="text-lg font-bold text-ink theme-arcade:font-pixel theme-arcade:text-base"
            >
              Tema
            </h2>
            <p className="text-sm text-ink-muted">
              Tersimpan di akunmu, jadi ikut saat kamu masuk dari perangkat lain.
            </p>
          </div>
          <ThemePicker />
        </section>

        <Card className="flex flex-col gap-4">
          <SectionHeading>Suara</SectionHeading>
          <SoundSection />
        </Card>

        {usesPassword && (
          <Card>
            <PasswordSection />
          </Card>
        )}

        <Card className="flex flex-col gap-4">
          <SectionHeading>Akun</SectionHeading>
          <div className="flex flex-col gap-3">
            <p className="text-sm leading-relaxed text-ink-muted">
              Setelah keluar, kamu kembali bermain sebagai tamu baru. Progres akunmu tetap tersimpan.
            </p>
            <Button variant="secondary" className="self-start" loading={signingOut} onClick={onSignOut}>
              Keluar
            </Button>
            {signOutError && (
              <Toast kind="error" onClose={onDismissSignOutError}>
                {signOutError}
              </Toast>
            )}
          </div>
          <Divider />
          <div className="flex flex-col gap-3">
            <h3 className="text-base leading-snug font-bold">Hapus akun</h3>
            <p className="text-sm leading-relaxed text-ink-muted">
              Menghapus profil, progres, nickname, dan posisimu di leaderboard untuk selamanya.
            </p>
            <Button variant="secondary" className="self-start" onClick={() => setDeleting(true)}>
              Hapus akun
            </Button>
          </div>
        </Card>
      </div>

      {deleting && (
        <DeleteAccountDialog
          usesPassword={usesPassword}
          onStart={onDeleteStart}
          onFailed={onDeleteFailed}
          onDeleted={onDeleted}
          onClose={() => setDeleting(false)}
        />
      )}
    </div>
  );
}

function Stats({ player }: { player: PlayerView }) {
  const today = useWibToday();
  const current = today ? displayStreak(player.streak, today) : player.streak.current;
  const rows: [string, string][] = [
    ["Streak sekarang", `${current} hari`],
    ["Streak terbaik", `${player.streak.best} hari`],
    ["Total bacaan", player.totalReadings.toLocaleString("id-ID")],
    ["Level selesai", `${player.completedIds.length} dari ${LEVELS.length}`],
  ];
  return (
    <Card className="flex flex-col gap-4">
      <SectionHeading>Statistik</SectionHeading>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-0.5">
            <dt className="text-sm text-ink-muted">{label}</dt>
            <dd className="text-lg font-bold tabular-nums theme-arcade:font-pixel theme-arcade:text-base">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

/**
 * "Sembunyikan aku dari leaderboard": a switch that moves at once and saves in the background (`POST
 * /api/profile/settings`). A failed save puts it back and says why. One save at a time.
 */
function HideFromLeaderboard({ hidden }: { hidden: boolean }) {
  const post = useProfilePost();
  const labelId = useId();
  const hintId = useId();
  // The value shown while the account document has not caught up yet, with the stored value it was based on.
  const [optimistic, setOptimistic] = useState<{
    value: boolean;
    from: boolean;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shown = optimistic && optimistic.from === hidden ? optimistic.value : hidden;

  async function toggle() {
    if (saving) return;
    const before = optimistic;
    const next = !shown;
    setOptimistic({ value: next, from: hidden });
    setError(null);
    setSaving(true);
    const result = await post<{ hideFromLeaderboard: boolean }>("/api/profile/settings", { hideFromLeaderboard: next });
    setSaving(false);
    if (result.ok) {
      clearLeaderboardCache(); // the kept board still has (or lacks) this player's row
    } else {
      setOptimistic(before);
      setError(result.error.message);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
        <span className="flex flex-col gap-0.5">
          <span id={labelId} className="text-base font-semibold">
            Sembunyikan aku dari leaderboard
          </span>
          <span id={hintId} className="text-sm leading-snug text-ink-muted">
            Nickname dan streak-mu tidak tampil di daftar peringkat. Bisa diubah kapan saja.
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-labelledby={labelId}
          aria-describedby={hintId}
          aria-busy={saving || undefined}
          checked={shown}
          onChange={toggle}
          className={SWITCH_INPUT}
        />
      </label>
      {error && <SectionError>{error}</SectionError>}
    </div>
  );
}
