import { canChange } from "@/lib/game/cooldown";

/** A lock the server reported (COOLDOWN 429): its date and its own message. */
export type ServerLock = { availableAt: Date; message: string };

export type Lock = { availableAt: Date | null; note?: string };

/**
 * What a CooldownButton shows: the server's COOLDOWN answer while it still applies (it is the truth), otherwise the
 * wait computed from the last change with `canChange`, for display only. `now` is null while the clock is unknown
 * (server rendering): nothing is locked then, and the server still refuses an early change.
 */
export function cooldownLock(lastChangedAt: Date | null, now: number | null, server: ServerLock | null): Lock {
  if (now === null) return { availableAt: null };
  if (server && server.availableAt.getTime() > now) return { availableAt: server.availableAt, note: server.message };
  const allowed = canChange(lastChangedAt, new Date(now));
  return { availableAt: allowed.ok ? null : allowed.availableAt };
}
