"use client";

import { CircleCheck, CircleAlert, LoaderCircle } from "lucide-react";
import { useEffect, useState, type Ref } from "react";
import { TextField } from "@/components/ui/text-field";
import { apiGet } from "@/lib/api/client";
import { NICKNAME_INVALID_MESSAGE } from "@/lib/api/errors";
import { useAuth } from "@/lib/firebase/auth-provider";
import { validateNickname } from "@/lib/game/nickname";

/** How long typing must pause before the availability check runs. */
export const NICKNAME_CHECK_DEBOUNCE_MS = 400;

export const NICKNAME_RULE = "3–20 karakter: huruf, angka, spasi, atau _. Tampil di leaderboard.";

type Availability = "idle" | "checking" | "available" | "taken" | "blocked";

type CheckResponse = { available: boolean; reason?: "FORMAT" | "BLOCKED" | "TAKEN" };

/**
 * Whether a nickname looks free, for information only: `register` decides for real, so a failed or slow check never
 * blocks anything. Waits 400 ms after the last change, and ignores answers to anything but the latest value.
 */
function useNicknameAvailability(raw: string): Availability {
  const { getIdToken } = useAuth();
  const [checked, setChecked] = useState<{ nickname: string; status: Availability } | null>(null);

  const local = validateNickname(raw);
  const nickname = local.ok ? local.nickname : null;

  useEffect(() => {
    if (nickname === null) return;
    // False once this value is replaced, or the field unmounts or hides: its answer is then stale and dropped.
    let active = true;
    const timer = setTimeout(() => {
      setChecked({ nickname, status: "checking" });
      void (async () => {
        let status: Availability = "idle";
        try {
          const token = await getIdToken();
          const result = await apiGet<CheckResponse>(`/api/nicknames/check?n=${encodeURIComponent(nickname)}`, token);
          if (result.ok) {
            if (result.data.available) status = "available";
            else if (result.data.reason === "TAKEN") status = "taken";
            else if (result.data.reason === "BLOCKED") status = "blocked";
          }
        } catch {
          // No token yet: say nothing.
        }
        if (active) setChecked({ nickname, status });
      })();
    }, NICKNAME_CHECK_DEBOUNCE_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [nickname, getIdToken]);

  if (!local.ok) return local.reason === "BLOCKED" ? "blocked" : "idle";
  return checked && checked.nickname === nickname ? checked.status : "idle";
}

function AvailabilityHint({ status }: { status: Availability }) {
  switch (status) {
    case "checking":
      return (
        <span className="inline-flex items-center gap-1.5">
          <LoaderCircle aria-hidden="true" className="size-4 shrink-0 motion-safe:animate-spin" />
          Memeriksa nickname…
        </span>
      );
    case "available":
      return (
        <span className="inline-flex items-center gap-1.5 font-semibold text-success">
          <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
          Nickname tersedia.
        </span>
      );
    case "taken":
      return (
        <span className="inline-flex items-center gap-1.5 font-semibold text-danger">
          <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
          Nickname ini sudah dipakai. Coba yang lain.
        </span>
      );
    case "blocked":
      return (
        <span className="inline-flex items-center gap-1.5 font-semibold text-danger">
          <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
          {NICKNAME_INVALID_MESSAGE.BLOCKED}
        </span>
      );
    case "idle":
      return NICKNAME_RULE;
  }
}

type NicknameFieldProps = {
  /** Defaults to "Nickname". */
  label?: string;
  value: string;
  onChange(value: string): void;
  error?: string | null;
  ref?: Ref<HTMLInputElement>;
};

/** The nickname input with the rule and a live availability hint. An error replaces the availability hint. */
export function NicknameField({ label = "Nickname", value, onChange, error, ref }: NicknameFieldProps) {
  const status = useNicknameAvailability(value);
  return (
    <TextField
      ref={ref}
      label={label}
      name="nickname"
      autoComplete="nickname"
      autoCapitalize="words"
      spellCheck={false}
      maxLength={40}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      error={error}
      hint={<AvailabilityHint status={error ? "idle" : status} />}
    />
  );
}

/** Client-side format check before sending; null when it looks fine (the server still decides). */
export function nicknameFormatError(raw: string): string | null {
  if (raw.trim() === "") return "Isi nickname dulu.";
  const result = validateNickname(raw);
  return result.ok ? null : NICKNAME_INVALID_MESSAGE[result.reason];
}
