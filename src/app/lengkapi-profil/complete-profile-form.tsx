"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { NicknameField, nicknameFormatError } from "@/components/game/nickname-field";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { apiPost } from "@/lib/api/client";
import { useAuth } from "@/lib/firebase/auth-provider";
import { usePlayer } from "@/lib/firebase/use-player";
import { normalizeNickname } from "@/lib/game/nickname";

const NOT_CONNECTED = "Belum tersambung. Muat ulang halaman lalu coba lagi.";

type CompleteProfileFormProps = {
  initialNickname?: string;
  /** A refusal from an earlier attempt (for example on /daftar): shown under the field, which gets focus. */
  initialError?: string | null;
  onDone(): void;
};

/** Sets the first nickname of a registered player: `POST /api/account/register`. */
export function CompleteProfileForm({ initialNickname = "", initialError = null, onDone }: CompleteProfileFormProps) {
  const { getIdToken } = useAuth();
  const [nickname, setNickname] = useState(initialNickname);
  const [error, setError] = useState<string | null>(initialError);
  const [busy, setBusy] = useState(false);
  const fieldRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialError) fieldRef.current?.focus();
  }, [initialError]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const formatError = nicknameFormatError(nickname);
    if (formatError) {
      setError(formatError);
      fieldRef.current?.focus();
      return;
    }
    setBusy(true);
    let message: string;
    try {
      const token = await getIdToken();
      const result = await apiPost<{ nickname: string }>(
        "/api/account/register",
        { nickname: normalizeNickname(nickname) },
        token,
      );
      if (result.ok) {
        onDone();
        return;
      }
      message = result.error.message;
    } catch {
      message = NOT_CONNECTED;
    }
    setBusy(false);
    setError(message);
    fieldRef.current?.focus();
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
      <NicknameField
        ref={fieldRef}
        value={nickname}
        onChange={(value) => {
          setNickname(value);
          setError(null);
        }}
        error={error}
      />
      <Button type="submit" variant="primary" className="w-full" loading={busy}>
        Simpan nickname
      </Button>
    </form>
  );
}

/**
 * /lengkapi-profil: a registered player without a nickname picks one. A guest is sent to /daftar, and a player who
 * already has a nickname to the map.
 */
export function CompleteProfile() {
  const router = useRouter();
  const { ready, isGuest } = useAuth();
  const { player, error } = usePlayer();
  const done = useRef(false);

  // Next keeps a left page in <Activity mode="hidden">: coming back starts over, so the redirect applies again.
  useLayoutEffect(() => {
    return () => {
      done.current = false;
    };
  }, []);

  useEffect(() => {
    if (!ready || done.current) return;
    if (isGuest) router.replace("/daftar");
    else if (player?.nickname) router.replace("/main");
  }, [ready, isGuest, player, router]);

  const waiting = !ready || isGuest || !player || player.nickname !== null;

  return (
    <Card className="flex flex-col gap-5">
      <p className="text-base leading-relaxed">
        Akunmu sudah terdaftar. Pilih nickname supaya akunmu lengkap dan bisa tampil di leaderboard.
      </p>
      {error ? (
        <p role="alert" className="text-sm font-semibold text-danger">
          Tidak bisa memuat profil. Periksa koneksi, lalu muat ulang.
        </p>
      ) : waiting ? (
        <p role="status" className="text-sm font-semibold text-ink-muted">
          Memuat profil…
        </p>
      ) : (
        <CompleteProfileForm
          onDone={() => {
            done.current = true;
            router.push("/main");
          }}
        />
      )}
    </Card>
  );
}
