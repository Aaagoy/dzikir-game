import { NICKNAME_SUBSTRING_BLOCKLIST, NICKNAME_TOKEN_BLOCKLIST } from "./nickname-blocklist";

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t" };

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
  const plain = lower.replace(/[013457]/g, (c) => LEET[c] ?? c);
  const tokens = plain.split(/[ _]+/);
  const squeezed = plain.replace(/[ _]/g, "");
  if (
    tokens.some((t) => NICKNAME_TOKEN_BLOCKLIST.includes(t)) ||
    NICKNAME_SUBSTRING_BLOCKLIST.some((word) => squeezed.includes(word))
  ) {
    return { ok: false, reason: "BLOCKED" };
  }
  return { ok: true, nickname, lower };
}
