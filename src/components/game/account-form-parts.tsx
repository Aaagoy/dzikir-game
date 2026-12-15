import Link from "next/link";
import type { ReactNode } from "react";
import { HUD } from "@/components/game/hud";
import { Card } from "@/components/ui/card";
import { authErrorMessage } from "@/lib/firebase/auth-errors";

/** Field-level checks shared by the account forms, before anything is sent. */
export function emailError(email: string): string | null {
  return email.trim() === "" ? authErrorMessage("auth/missing-email") : null;
}

const EMAIL_MESSAGES = new Set(
  ["auth/invalid-email", "auth/missing-email", "auth/email-already-in-use", "auth/user-disabled"].map(authErrorMessage),
);
const PASSWORD_MESSAGES = new Set(
  ["auth/missing-password", "auth/weak-password", "auth/wrong-password"].map(authErrorMessage),
);

/** Which field an account flow's error message belongs under; null = the form as a whole. */
export function fieldForMessage(message: string): "email" | "password" | null {
  if (EMAIL_MESSAGES.has(message)) return "email";
  if (PASSWORD_MESSAGES.has(message)) return "password";
  return null;
}

/** An error about the whole form (not one field), on `--surface`. */
export function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-sm leading-snug font-semibold text-danger">
      {children}
    </p>
  );
}

/** "atau" between the email form and the Google button. */
export function OrDivider() {
  return (
    <div className="flex items-center gap-3 text-sm text-ink-muted" aria-hidden="true">
      <span className="h-(--border-width) flex-1 bg-surface-border" />
      atau
      <span className="h-(--border-width) flex-1 bg-surface-border" />
    </div>
  );
}

/** A text link on the sky under the card ("Sudah punya akun? Masuk"), 44 px tall. */
export function SkyLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center self-center rounded-control px-3 text-sm font-semibold text-ink underline decoration-1 underline-offset-4 hover:decoration-2"
    >
      {children}
    </Link>
  );
}

/** The page frame of the account pages: back link, title, an optional `nav` (SiteNav on /profil), and a 480 px column. */
export function AccountPageFrame({ title, nav, children }: { title: string; nav?: ReactNode; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col">
      <HUD title={title} backHref="/main" />
      {nav}
      <div className="flex flex-1 flex-col gap-4 px-4 pt-2 pb-10">{children}</div>
    </main>
  );
}

/** Shown on /daftar and /masuk to a registered player while the redirect to their profile happens. */
export function AccountRedirecting() {
  return (
    <Card>
      <p role="status" className="text-sm font-semibold text-ink-muted">
        Membuka akunmu…
      </p>
    </Card>
  );
}
