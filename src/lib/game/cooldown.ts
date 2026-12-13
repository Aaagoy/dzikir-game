export const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

/** Whether a nickname/avatar change is allowed at `now`. Exactly 7 x 24 h after the last change is allowed. */
export function canChange(
  lastChangedAt: Date | null,
  now: Date,
): { ok: true } | { ok: false; availableAt: Date } {
  if (lastChangedAt === null) return { ok: true };
  const availableAt = new Date(lastChangedAt.getTime() + COOLDOWN_MS);
  return now.getTime() >= availableAt.getTime() ? { ok: true } : { ok: false, availableAt };
}
