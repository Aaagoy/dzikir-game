"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { NicknameField, nicknameFormatError } from "@/components/game/nickname-field";
import { Button, buttonClasses } from "@/components/ui/button";
import { CooldownButton } from "@/components/ui/cooldown-button";
import { clearLeaderboardCache } from "@/lib/firebase/leaderboard-cache";
import { normalizeNickname } from "@/lib/game/nickname";
import { cooldownLock, type ServerLock } from "./cooldown-lock";
import { SectionStatus, SubHeading } from "./profile-parts";
import { cooldownUntil, useProfilePost } from "./use-profile-post";

type NicknameSectionProps = { nickname: string | null; changedAt: Date | null; now: number | null };

/** Change the nickname (PRD §4.7): once per 7 days; the first nickname does not count. */
export function NicknameSection({ nickname, changedAt, now }: NicknameSectionProps) {
  const post = useProfilePost();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [serverLock, setServerLock] = useState<ServerLock | null>(null);
  const fieldRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const lock = cooldownLock(changedAt, now, serverLock);

  function open() {
    setValue(nickname ?? "");
    setError(null);
    setDone(false);
    setEditing(true);
    queueMicrotask(() => fieldRef.current?.select());
  }

  function close() {
    setEditing(false);
    setError(null);
    queueMicrotask(() => triggerRef.current?.focus());
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const formatError = nicknameFormatError(value);
    if (formatError) {
      setError(formatError);
      fieldRef.current?.focus();
      return;
    }
    const next = normalizeNickname(value);
    if (next === nickname) {
      setError("Nickname ini sama dengan yang sekarang.");
      fieldRef.current?.focus();
      return;
    }
    setBusy(true);
    const result = await post<{ nickname: string; nextChangeAt: string }>("/api/profile/nickname", { nickname: next });
    setBusy(false);
    if (result.ok) {
      clearLeaderboardCache(); // the kept board still shows the old nickname
      setDone(true);
      close();
      return;
    }
    const until = cooldownUntil(result.error);
    if (until) {
      // The server says the wait is not over: lock the button with its date and message.
      setServerLock({ availableAt: until, message: result.error.message });
      close();
      return;
    }
    setError(result.error.message);
    fieldRef.current?.focus();
  }

  return (
    <div className="flex flex-col gap-3">
      <SubHeading>Nickname</SubHeading>
      {nickname === null ? (
        <>
          <p className="text-sm leading-relaxed text-ink-muted">
            Kamu belum punya nickname. Pilih dulu supaya akunmu bisa tampil di leaderboard.
          </p>
          <Link href="/lengkapi-profil" className={buttonClasses("primary", "self-start")}>
            Pilih nickname
          </Link>
        </>
      ) : editing ? (
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
          <NicknameField ref={fieldRef} label="Nickname baru" value={value} onChange={(v) => {
            setValue(v);
            setError(null);
          }} error={error} />
          <p className="text-sm leading-snug text-ink-muted">Setelah diganti, nickname baru bisa diganti lagi 7 hari kemudian.</p>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant="primary" loading={busy}>
              Simpan nickname
            </Button>
            <Button variant="ghost" onClick={close} disabled={busy}>
              Batal
            </Button>
          </div>
        </form>
      ) : (
        <>
          <p className="text-sm leading-relaxed text-ink-muted">Tampil di leaderboard. Bisa diganti sekali dalam 7 hari.</p>
          <CooldownButton ref={triggerRef} variant="secondary" availableAt={lock.availableAt} note={lock.note} onClick={open}>
            Ganti nickname
          </CooldownButton>
        </>
      )}
      {done && <SectionStatus>Nickname diganti.</SectionStatus>}
    </div>
  );
}
