"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import {
  AccountRedirecting,
  emailError,
  fieldForMessage,
  FormError,
  GoogleMark,
  OrDivider,
  SkyLink,
} from "@/components/game/account-form-parts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/text-field";
import { signInWithEmail, signInWithGoogle, useAccountDeps, type AccountResult } from "@/lib/firebase/account";
import { isSignedInAccount, setAccountFlash, stepAfterAccount } from "@/lib/firebase/account-flash";
import { authErrorMessage } from "@/lib/firebase/auth-errors";
import { useAuth } from "@/lib/firebase/auth-provider";
import { usePlayer } from "@/lib/firebase/use-player";

type Field = "email" | "password";
type Errors = Partial<Record<Field | "form" | "google", string | null>>;

/**
 * /masuk (PRD §4.3, §4.4): email + password, or Google. A guest's progress on this device is merged into the account;
 * the map then says so. A registered player is sent to /profil.
 */
export function SignInForm() {
  const router = useRouter();
  const deps = useAccountDeps();
  const { ready, isGuest } = useAuth();
  const { player, error: playerError } = usePlayer();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  // From the first submit on, this page handles where to go; the "already registered" redirect stays out of it.
  const [inFlow, setInFlow] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const focusField = (field: Field) => ({ email: emailRef, password: passwordRef })[field].current?.focus();

  // Next keeps a left page in <Activity mode="hidden">: coming back starts a fresh form (and forgets the password).
  useLayoutEffect(() => {
    return () => {
      setInFlow(false);
      setPassword("");
      setErrors({});
      setBusy(null);
    };
  }, []);

  useEffect(() => {
    if (!ready || isGuest || inFlow) return;
    // A profile that failed to load would leave "Membuka akunmu…" up forever: /profil shows the load error instead.
    if (playerError) router.replace("/profil");
    else if (player) router.replace(player.nickname ? "/profil" : "/lengkapi-profil");
  }, [ready, isGuest, inFlow, player, playerError, router]);

  function finish(result: AccountResult, source: "email" | "google") {
    const step = stepAfterAccount(result, isSignedInAccount(deps));
    if (step.kind === "go") {
      if (step.flash) setAccountFlash(step.flash);
      router.push(step.href); // stays loading until the next page shows
      return;
    }
    // "nickname" cannot come from signing in (no nickname is sent); handle it like any message that keeps the form.
    setInFlow(false);
    setBusy(null);
    const field = source === "email" ? fieldForMessage(step.message) : null;
    if (field) {
      setErrors({ [field]: step.message });
      focusField(field);
    } else {
      setErrors({ [source === "email" ? "form" : "google"]: step.message });
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const next: Errors = {
      email: emailError(email),
      password: password === "" ? authErrorMessage("auth/missing-password") : null,
    };
    setErrors(next);
    const firstInvalid = (["email", "password"] as const).find((field) => next[field]);
    if (firstInvalid) {
      focusField(firstInvalid);
      return;
    }
    setInFlow(true);
    setBusy("email");
    finish(await signInWithEmail({ email, password }, deps), "email");
  }

  function onGoogle() {
    if (busy) return;
    setErrors({});
    setInFlow(true);
    setBusy("google");
    // Called straight from the tap, so the popup opens before any await and the browser does not block it.
    void signInWithGoogle(deps).then((result) => finish(result, "google"));
  }

  const clearError = (key: Field) => setErrors((current) => ({ ...current, [key]: null, form: null }));

  // A registered visitor is about to be sent on: show that instead of a form they cannot use.
  if (ready && !isGuest && !inFlow) return <AccountRedirecting />;

  return (
    <>
      <Card className="flex flex-col gap-5">
        <p className="text-base leading-relaxed">
          Kalau kamu sudah main sebagai tamu di perangkat ini, progresnya digabung ke akunmu.
        </p>
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
          <TextField
            ref={emailRef}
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
              clearError("email");
            }}
            error={errors.email}
          />
          <TextField
            ref={passwordRef}
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              clearError("password");
            }}
            error={errors.password}
            labelAside={
              <Link
                href="/lupa-password"
                className="-my-3 inline-flex min-h-11 items-center rounded-control px-1 text-sm font-semibold text-ink underline decoration-1 underline-offset-4 hover:decoration-2"
              >
                Lupa password?
              </Link>
            }
          />
          {errors.form && <FormError>{errors.form}</FormError>}
          <Button
            type="submit"
            variant="primary"
            className="mt-1 w-full"
            loading={busy === "email"}
            disabled={busy === "google"}
          >
            Masuk
          </Button>
        </form>
        <OrDivider />
        <div className="flex flex-col gap-2">
          <Button
            variant="secondary"
            className="w-full"
            onClick={onGoogle}
            loading={busy === "google"}
            disabled={busy === "email"}
          >
            {busy !== "google" && <GoogleMark />}
            Masuk dengan Google
          </Button>
          {errors.google && <FormError>{errors.google}</FormError>}
        </div>
      </Card>
      <SkyLink href="/daftar">Belum punya akun? Daftar</SkyLink>
    </>
  );
}
