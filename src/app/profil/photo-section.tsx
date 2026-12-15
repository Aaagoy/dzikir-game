"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { CooldownButton } from "@/components/ui/cooldown-button";
import { compressAvatar } from "@/lib/profile/avatar-compress";
import { cooldownLock, type ServerLock } from "./cooldown-lock";
import { SectionError, SectionStatus, SubHeading } from "./profile-parts";
import { cooldownUntil, useProfilePost } from "./use-profile-post";

type PhotoSectionProps = { hasPhoto: boolean; changedAt: Date | null; now: number | null };

type Step =
  | { kind: "idle" }
  | { kind: "reading" }
  /** A compressed photo waiting for "Pasang foto": changing it starts a 7-day wait, so it is never sent on pick. */
  | { kind: "preview"; dataUrl: string }
  | { kind: "confirm-remove" };

const ACCEPT = "image/jpeg,image/png,image/webp";

/**
 * Change or remove the photo (PRD §4.7): picked, shrunk in the browser to 256 x 256 (`compressAvatar`), previewed, and
 * only then sent. Removing asks once more, because it counts as a change too.
 */
export function PhotoSection({ hasPhoto, changedAt, now }: PhotoSectionProps) {
  const post = useProfilePost();
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [serverLock, setServerLock] = useState<ServerLock | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const lock = cooldownLock(changedAt, now, serverLock);

  function pick() {
    setError(null);
    setDone(null);
    inputRef.current?.click();
  }

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // picking the same file again still fires a change
    if (!file) return;
    setStep({ kind: "reading" });
    const result = await compressAvatar(file);
    if (result.ok) {
      setStep({ kind: "preview", dataUrl: result.dataUrl });
    } else {
      setStep({ kind: "idle" });
      setError(result.message);
    }
  }

  function cancel() {
    setStep({ kind: "idle" });
    queueMicrotask(() => triggerRef.current?.focus());
  }

  async function send(avatar: string | null) {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await post<{ nextChangeAt: string }>("/api/profile/avatar", { avatar });
    setBusy(false);
    if (result.ok) {
      setDone(avatar === null ? "Foto profil dihapus." : "Foto profil dipasang.");
      cancel();
      return;
    }
    const until = cooldownUntil(result.error);
    if (until) {
      setServerLock({ availableAt: until, message: result.error.message });
      cancel();
      return;
    }
    setError(result.error.message);
  }

  return (
    <div className="flex flex-col gap-3">
      <SubHeading>Foto profil</SubHeading>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        aria-label="Pilih foto"
        tabIndex={-1}
        className="sr-only"
        onChange={onFile}
      />
      {step.kind === "preview" ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL, not a remote image */}
            <img
              src={step.dataUrl}
              alt="Pratinjau foto profil baru"
              width={96}
              height={96}
              className="size-24 shrink-0 rounded-control border-(length:--border-width) border-surface-border object-cover"
            />
            <p className="text-sm leading-relaxed">
              Pasang foto ini? Setelah dipasang, foto bisa diganti lagi 7 hari kemudian.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" loading={busy} onClick={() => send(step.dataUrl)}>
              Pasang foto
            </Button>
            <Button variant="ghost" onClick={cancel} disabled={busy}>
              Batal
            </Button>
          </div>
        </div>
      ) : step.kind === "confirm-remove" ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm leading-relaxed">
            Hapus foto profil? Avatar kembali ke huruf awal nickname, dan foto baru bisa dipasang lagi 7 hari kemudian.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" loading={busy} onClick={() => send(null)}>
              Ya, hapus foto
            </Button>
            <Button variant="ghost" onClick={cancel} disabled={busy}>
              Batal
            </Button>
          </div>
        </div>
      ) : (
        <>
          <p className="text-sm leading-relaxed text-ink-muted">
            JPG, PNG, atau WebP. Hanya tampil di profilmu, tidak di leaderboard. Bisa diganti sekali dalam 7 hari.
          </p>
          <div className="flex flex-wrap items-start gap-3">
            <CooldownButton
              ref={triggerRef}
              variant="secondary"
              availableAt={lock.availableAt}
              note={lock.note}
              loading={step.kind === "reading"}
              onClick={pick}
            >
              Ganti foto
            </CooldownButton>
            {hasPhoto && lock.availableAt === null && (
              <Button
                variant="ghost"
                onClick={() => {
                  setError(null);
                  setDone(null);
                  setStep({ kind: "confirm-remove" });
                }}
              >
                Hapus foto
              </Button>
            )}
          </div>
        </>
      )}
      {error && <SectionError>{error}</SectionError>}
      {done && <SectionStatus>{done}</SectionStatus>}
    </div>
  );
}
