"use client";

import { useRef, useState, type FormEvent } from "react";
import { FormError } from "@/components/game/account-form-parts";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { changePassword, MIN_PASSWORD_LENGTH, useAccountDeps } from "@/lib/firebase/account";
import { authErrorMessage } from "@/lib/firebase/auth-errors";
import { SectionHeading, SectionStatus } from "./profile-parts";

const WRONG_OLD = "Password lama salah.";
const NEW_TOO_SHORT = "Password baru minimal 8 karakter.";

type Errors = { old?: string; next?: string; form?: string };

/** Change the password of an email account (PRD §4.7): the old one first, then the new one. Not limited. */
export function PasswordSection() {
  const deps = useAccountDeps();
  const [open, setOpen] = useState(false);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const oldRef = useRef<HTMLInputElement>(null);
  const newRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  function reset() {
    setOldPassword("");
    setNewPassword("");
    setErrors({});
  }

  function close() {
    reset();
    setOpen(false);
    queueMicrotask(() => triggerRef.current?.focus());
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (oldPassword === "") {
      setErrors({ old: authErrorMessage("auth/missing-password") });
      oldRef.current?.focus();
      return;
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setErrors({ next: NEW_TOO_SHORT });
      newRef.current?.focus();
      return;
    }
    setBusy(true);
    const result = await changePassword(oldPassword, newPassword, deps);
    setBusy(false);
    if (result.kind === "ok") {
      setDone(true);
      close();
      return;
    }
    if (result.message === WRONG_OLD) {
      setErrors({ old: result.message });
      oldRef.current?.focus();
    } else if (result.message === NEW_TOO_SHORT || result.message === authErrorMessage("auth/weak-password")) {
      setErrors({ next: result.message });
      newRef.current?.focus();
    } else {
      setErrors({ form: result.message });
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <SectionHeading>Password</SectionHeading>
      {open ? (
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
          <TextField
            ref={oldRef}
            label="Password lama"
            type="password"
            name="current-password"
            autoComplete="current-password"
            value={oldPassword}
            onChange={(e) => {
              setOldPassword(e.target.value);
              setErrors({});
            }}
            error={errors.old}
          />
          <TextField
            ref={newRef}
            label="Password baru"
            type="password"
            name="new-password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value);
              setErrors({});
            }}
            error={errors.next}
            hint={`Minimal ${MIN_PASSWORD_LENGTH} karakter.`}
          />
          {errors.form && <FormError>{errors.form}</FormError>}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant="primary" loading={busy}>
              Simpan password
            </Button>
            <Button variant="ghost" onClick={close} disabled={busy}>
              Batal
            </Button>
          </div>
        </form>
      ) : (
        <>
          <p className="text-sm leading-relaxed text-ink-muted">Untuk masuk dengan email. Perlu password lama.</p>
          <Button
            ref={triggerRef}
            variant="secondary"
            className="self-start"
            onClick={() => {
              setDone(false);
              setOpen(true);
              queueMicrotask(() => oldRef.current?.focus());
            }}
          >
            Ganti password
          </Button>
        </>
      )}
      {done && <SectionStatus>Password diganti.</SectionStatus>}
    </div>
  );
}
