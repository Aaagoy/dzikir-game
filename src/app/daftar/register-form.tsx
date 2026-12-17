"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { CompleteProfileForm } from "@/app/lengkapi-profil/complete-profile-form";
import { LEVELS } from "@/content/levels";
import {
  AccountRedirecting,
  emailError,
  fieldForMessage,
  FormError,
  GoogleMark,
  OrDivider,
  SkyLink,
} from "@/components/game/account-form-parts";
import { NicknameField, nicknameFormatError } from "@/components/game/nickname-field";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/text-field";
import {
  MIN_PASSWORD_LENGTH,
  registerWithEmail,
  registerWithGoogle,
  useAccountDeps,
  type AccountResult,
} from "@/lib/firebase/account";
import { isSignedInAccount, setAccountFlash, stepAfterAccount } from "@/lib/firebase/account-flash";
import { useAuth } from "@/lib/firebase/auth-provider";
import { usePlayer } from "@/lib/firebase/use-player";
import { normalizeNickname } from "@/lib/game/nickname";

type Field = "nickname" | "email" | "password";
type Errors = Partial<Record<Field | "form" | "google", string | null>>;

const FIELDS: readonly Field[] = ["nickname", "email", "password"];

/**
 * /daftar (PRD §4.4): nickname + email + password, or nickname + Google. The guest is linked, so its progress stays.
 * A registered player is sent on (to /profil, or to /lengkapi-profil without a nickname).
 */
export function RegisterForm() {
  const router = useRouter();
  const deps = useAccountDeps();
  const { ready, isGuest } = useAuth();
  const { player, error: playerError } = usePlayer();

  const [nickname, setNickname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  /** Set when the account was created but the nickname was refused: the message to show under the field. */
  const [nicknameStep, setNicknameStep] = useState<string | null>(null);
  // From the first submit on, this page handles where to go; the "already registered" redirect stays out of it.
  const [inFlow, setInFlow] = useState(false);
  const nicknameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const focusField = (field: Field) => ({ nickname: nicknameRef, email: emailRef, password: passwordRef })[field].current?.focus();

  // Next keeps a left page in <Activity mode="hidden">: coming back starts a fresh form (and forgets the password).
  useLayoutEffect(() => {
    return () => {
      setInFlow(false);
      setPassword("");
      setErrors({});
      setBusy(null);
      setNicknameStep(null);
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
    switch (step.kind) {
      case "go":
        if (step.flash) setAccountFlash(step.flash);
        router.push(step.href); // stays loading until the map shows
        return;
      case "nickname":
        setBusy(null);
        setNicknameStep(step.message);
        return;
      case "stay": {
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
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const next: Errors = {
      nickname: nicknameFormatError(nickname),
      email: emailError(email),
      password: password.length < MIN_PASSWORD_LENGTH ? `Password minimal ${MIN_PASSWORD_LENGTH} karakter.` : null,
    };
    setErrors(next);
    const firstInvalid = FIELDS.find((field) => next[field]);
    if (firstInvalid) {
      focusField(firstInvalid);
      return;
    }
    setInFlow(true);
    setBusy("email");
    finish(await registerWithEmail({ nickname: normalizeNickname(nickname), email, password }, deps), "email");
  }

  function onGoogle() {
    if (busy) return;
    const nicknameError = nicknameFormatError(nickname);
    setErrors({ nickname: nicknameError });
    if (nicknameError) {
      focusField("nickname");
      return;
    }
    setInFlow(true);
    setBusy("google");
    // Called straight from the tap, so the popup opens before any await and the browser does not block it.
    void registerWithGoogle({ nickname: normalizeNickname(nickname) }, deps).then((result) => finish(result, "google"));
  }

  const clearError = (key: keyof Errors) => setErrors((current) => ({ ...current, [key]: null, form: null }));

  // A registered visitor is about to be sent on: show that instead of a form they cannot use.
  if (ready && !isGuest && !inFlow) return <AccountRedirecting />;

  if (nicknameStep !== null) {
    return (
      <Card className="flex flex-col gap-5">
        <p className="text-base leading-relaxed">
          Akunmu sudah dibuat dan progresmu ikut pindah. Simpan nickname untuk menyelesaikan pendaftaran.
        </p>
        <CompleteProfileForm initialNickname={nickname} initialError={nicknameStep} onDone={() => router.push("/main")} />
      </Card>
    );
  }

  return (
    <>
      <Card className="flex flex-col gap-5">
        <p className="text-base leading-relaxed">
          {`Dengan akun, semua ${LEVELS.length} level terbuka, kamu tampil di leaderboard, dan bisa masuk dari perangkat lain. Progres yang sudah kamu kumpulkan sebagai tamu ikut pindah ke akunmu.`}
        </p>
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
          <NicknameField
            ref={nicknameRef}
            value={nickname}
            onChange={(value) => {
              setNickname(value);
              clearError("nickname");
            }}
            error={errors.nickname}
          />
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
            autoComplete="new-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              clearError("password");
            }}
            error={errors.password}
            hint={errors.password ? undefined : `Minimal ${MIN_PASSWORD_LENGTH} karakter.`}
          />
          {errors.form && <FormError>{errors.form}</FormError>}
          <Button
            type="submit"
            variant="primary"
            className="mt-1 w-full"
            loading={busy === "email"}
            disabled={busy === "google"}
          >
            Daftar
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
            Daftar dengan Google
          </Button>
          <p className="text-sm text-ink-muted">Dengan Google, cukup isi nickname di atas.</p>
          {errors.google && <FormError>{errors.google}</FormError>}
        </div>
      </Card>
      <SkyLink href="/masuk">Sudah punya akun? Masuk</SkyLink>
    </>
  );
}
