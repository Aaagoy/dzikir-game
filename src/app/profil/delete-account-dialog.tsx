"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { FormError } from "@/components/game/account-form-parts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/text-field";
import { deleteAccount, useAccountDeps } from "@/lib/firebase/account";
import { authErrorMessage } from "@/lib/firebase/auth-errors";

export const CONFIRM_WORD = "HAPUS";

type DeleteAccountDialogProps = {
  /** Reauthenticate with the password (an email account) instead of a Google popup. */
  usesPassword: boolean;
  /** Called right before the flow starts, so the page does not treat the sign-out that follows as a guest visit. */
  onStart(): void;
  /** Called when the flow failed and the player is still signed in. */
  onFailed(): void;
  onDeleted(): void;
  onClose(): void;
};

/**
 * "Hapus akun" (PRD §4.7): type HAPUS, sign in again (password, or a Google popup), then delete for good. A native modal
 * <dialog>: focus stays inside, and Escape or "Batal" closes it unless the delete is running.
 */
export function DeleteAccountDialog({ usesPassword, onStart, onFailed, onDeleted, onClose }: DeleteAccountDialogProps) {
  const deps = useAccountDeps();
  const ref = useRef<HTMLDialogElement>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const [password, setPassword] = useState("");
  const [typed, setTyped] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const confirmed = typed.trim() === CONFIRM_WORD;

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal?.();
    firstFieldRef.current?.focus();
  }, []);

  // Close the modal before Activity hides the page; an open modal left in the top layer would keep the rest inert.
  useLayoutEffect(() => {
    const dialog = ref.current;
    return () => {
      if (dialog?.open) dialog.close?.();
    };
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !confirmed) return;
    if (usesPassword && password === "") {
      setPasswordError(authErrorMessage("auth/missing-password"));
      return;
    }
    setBusy(true);
    setFormError(null);
    onStart();
    const result = await deleteAccount(usesPassword ? { password } : {}, deps);
    if (result.kind === "ok") {
      onDeleted();
      return;
    }
    onFailed();
    setBusy(false);
    setFormError(result.message);
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // Escape: stay open while the delete runs; otherwise let it close and tell the page.
      onCancel={(e) => {
        if (busy) e.preventDefault();
      }}
      onClose={() => {
        if (!ref.current?.open) onClose();
      }}
      className="m-auto w-[min(30rem,calc(100vw-2rem))] bg-transparent p-0 text-ink"
    >
      <Card className="flex flex-col gap-4">
        <h2 id={titleId} className="text-lg leading-snug font-bold theme-arcade:font-pixel theme-arcade:text-base">
          Hapus akun
        </h2>
        <p className="text-base leading-relaxed">
          Profil, progres, nickname, dan posisimu di leaderboard dihapus permanen. Ini tidak bisa dibatalkan.
        </p>
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
          {usesPassword ? (
            <TextField
              ref={firstFieldRef}
              label="Password"
              type="password"
              name="current-password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setPasswordError(null);
              }}
              error={passwordError}
              hint="Untuk memastikan ini memang kamu."
            />
          ) : (
            <p className="text-sm leading-relaxed text-ink-muted">
              Setelah menekan tombol hapus, kamu diminta masuk dengan Google sekali lagi.
            </p>
          )}
          <TextField
            ref={usesPassword ? undefined : firstFieldRef}
            label={`Ketik ${CONFIRM_WORD}`}
            name="confirm"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            hint="Huruf besar semua, untuk mengonfirmasi."
          />
          {formError && <FormError>{formError}</FormError>}
          <div className="flex flex-col-reverse gap-3 min-[400px]:flex-row min-[400px]:justify-end">
            <Button variant="ghost" onClick={onClose} disabled={busy}>
              Batal
            </Button>
            <Button type="submit" variant="danger" loading={busy} aria-disabled={!confirmed || busy || undefined}>
              Hapus akun permanen
            </Button>
          </div>
        </form>
      </Card>
    </dialog>
  );
}
