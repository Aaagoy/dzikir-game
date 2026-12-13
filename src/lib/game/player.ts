import { isThemePref, type ThemePref } from "@/lib/theme/resolve";
import { EMPTY_STREAK, type Streak } from "./streak";

export type PlayerView = {
  completedIds: number[];
  streak: Streak;
  totalReadings: number;
  isGuest: boolean;
  /** Null for guests and for registered players who still have to complete their profile. */
  nickname: string | null;
  /** WebP data URL, shown only on the player's own profile and HUD (never on the leaderboard). */
  avatar: string | null;
  hideFromLeaderboard: boolean;
  theme: ThemePref;
  /** Null = never changed (the first nickname does not count). */
  nicknameChangedAt: Date | null;
  avatarChangedAt: Date | null;
};

const AVATAR_PREFIX = "data:image/webp;base64,";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonNegativeInt(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

function dateOrNull(value: unknown): string | null {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

function toStreak(value: unknown): Streak {
  if (!isRecord(value)) return EMPTY_STREAK;
  const current = nonNegativeInt(value.current);
  const best = nonNegativeInt(value.best);
  if (current === null || best === null) return EMPTY_STREAK;
  return { current, best, lastActiveDate: dateOrNull(value.lastActiveDate), since: dateOrNull(value.since) };
}

/** A Firestore `Timestamp` (anything with `toDate()`) or a `Date`, as a valid `Date`; otherwise null. */
function timestampOrNull(value: unknown): Date | null {
  let date: unknown = value;
  if (isRecord(value) && typeof value.toDate === "function") {
    try {
      date = (value.toDate as () => unknown)();
    } catch {
      return null;
    }
  }
  return date instanceof Date && !Number.isNaN(date.getTime()) ? date : null;
}

/** Maps a raw `users/{uid}` document (or nothing, for a brand-new guest) to what the UI needs. */
export function toPlayerView(doc: Record<string, unknown> | undefined, isGuest: boolean): PlayerView {
  const levels = doc && isRecord(doc.levels) ? doc.levels : {};
  const completedIds = Object.keys(levels)
    .filter((key) => /^\d+$/.test(key))
    .map(Number)
    .sort((a, b) => a - b);
  return {
    completedIds,
    streak: toStreak(doc?.streak),
    totalReadings: nonNegativeInt(doc?.totalReadings) ?? 0,
    isGuest,
    nickname: typeof doc?.nickname === "string" && doc.nickname.length > 0 ? doc.nickname : null,
    avatar: typeof doc?.avatar === "string" && doc.avatar.startsWith(AVATAR_PREFIX) ? doc.avatar : null,
    hideFromLeaderboard: doc?.hideFromLeaderboard === true,
    theme: isThemePref(doc?.theme) ? doc.theme : "auto",
    nicknameChangedAt: timestampOrNull(doc?.nicknameChangedAt),
    avatarChangedAt: timestampOrNull(doc?.avatarChangedAt),
  };
}
