import { NICKNAME_BLOCKLIST } from "./nickname-blocklist";

const NICKNAME_PATTERN = /^[A-Za-z0-9 _]{3,20}$/;

/** Trims and collapses runs of spaces into one. */
export function normalizeNickname(raw: string): string {
  return raw.trim().replace(/ {2,}/g, " ");
}

export type NicknameResult =
  | { ok: true; nickname: string; lower: string }
  | { ok: false; reason: "FORMAT" | "BLOCKED" };

export function validateNickname(raw: string): NicknameResult {
  const nickname = normalizeNickname(raw);
  if (!NICKNAME_PATTERN.test(nickname)) return { ok: false, reason: "FORMAT" };
  const lower = nickname.toLowerCase();
  const squeezed = lower.replace(/[ _]/g, "");
  if (NICKNAME_BLOCKLIST.some((word) => squeezed.includes(word))) return { ok: false, reason: "BLOCKED" };
  return { ok: true, nickname, lower };
}
