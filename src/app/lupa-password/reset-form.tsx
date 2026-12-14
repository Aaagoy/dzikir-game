"use client";

import { CircleCheck } from "lucide-react";
import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { emailError, SkyLink } from "@/components/game/account-form-parts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/text-field";
import { sendReset, useResetDeps } from "@/lib/firebase/password-reset";

/**
 * /lupa-password: sends Firebase's reset email. The answer is the same whether or not the email has an account
 * (`sendReset`), so the page never reveals who is registered.
 */
export function ResetForm() {
  const deps = useResetDeps(); // Auth only: this page never loads Firestore
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fieldRef = useRef<HTMLInputElement>(null);

  // Next keeps a left page in <Activity mode="hidden">: coming back starts over.
  useLayoutEffect(() => {
    return () => {
      setSent(null);
      setError(null);
      setBusy(false);
    };
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const missing = emailError(email);
    if (missing) {
      setError(missing);
      fieldRef.current?.focus();
      return;
    }
    setBusy(true);
    setSent(null);
    const result = await sendReset(email, deps);
    setBusy(false);
    if (result.kind === "ok") {
      setSent(result.message);
    } else {
      setError(result.message);
      fieldRef.current?.focus();
    }
  }

  return (
    <>
      <Card className="flex flex-col gap-5">
        <p className="text-base leading-relaxed">Masukkan email akunmu. Kami kirim tautan untuk membuat password baru.</p>
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
          <TextField
            ref={fieldRef}
            label="Email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
            error={error}
          />
          <Button type="submit" variant="primary" className="mt-1 w-full" loading={busy}>
            Kirim tautan reset
          </Button>
        </form>
        <div role="status">
          {sent && (
            <p className="flex items-start gap-2 text-sm leading-snug font-semibold text-ink">
              <CircleCheck aria-hidden="true" className="size-5 shrink-0 text-success" />
              <span>
                {sent} Periksa juga folder spam.
              </span>
            </p>
          )}
        </div>
      </Card>
      <SkyLink href="/masuk">Kembali ke Masuk</SkyLink>
    </>
  );
}
