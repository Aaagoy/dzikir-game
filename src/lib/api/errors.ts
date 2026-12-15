import { formatWibLongDate } from "@/lib/time/wib";

export type ApiErrorCode =
  | "UNAUTHENTICATED"
  | "INVALID_REQUEST"
  | "TRIAL_LIMIT"
  | "LEVEL_LOCKED"
  | "RUN_NOT_FOUND"
  | "TOO_FAST"
  | "COOLDOWN"
  | "NICKNAME_TAKEN"
  | "NICKNAME_INVALID"
  | "AVATAR_INVALID"
  | "MERGE_TICKET_INVALID"
  | "REAUTH_REQUIRED"
  | "NOT_REGISTERED"
  | "INTERNAL";

const STATUS: Record<ApiErrorCode, number> = {
  UNAUTHENTICATED: 401,
  INVALID_REQUEST: 400,
  TRIAL_LIMIT: 403,
  LEVEL_LOCKED: 403,
  RUN_NOT_FOUND: 404,
  TOO_FAST: 422,
  COOLDOWN: 429,
  NICKNAME_TAKEN: 409,
  NICKNAME_INVALID: 400,
  AVATAR_INVALID: 400,
  MERGE_TICKET_INVALID: 400,
  REAUTH_REQUIRED: 401,
  NOT_REGISTERED: 403,
  INTERNAL: 500,
};

/** Uniform API error: `{ error: { code, message, availableAt? } }` (ARCHITECTURE §6). */
export function apiError(code: ApiErrorCode, message: string, extra?: { availableAt?: string }): Response {
  return Response.json({ error: { code, message, ...extra } }, { status: STATUS[code] });
}

/**
 * Server log for an unexpected route error: the route, the error name and its message only. Never the request body,
 * the token, or user data (AGENTS.md rule 1, ARCHITECTURE §6).
 */
export function logRouteError(route: string, err: unknown): void {
  const what = err instanceof Error ? `${err.name}: ${err.message}` : `NonError: ${typeof err}`;
  console.error(`[${route}] ${what}`);
}

/** `NICKNAME_INVALID` message for each `validateNickname` failure reason. */
export const NICKNAME_INVALID_MESSAGE = {
  FORMAT: "Nickname 3–20 karakter: huruf, angka, spasi, atau _.",
  BLOCKED: "Nickname ini tidak bisa dipakai.",
} as const;

/** `AVATAR_INVALID` message: the photo is not a WebP or JPEG data URL of at most 80 KB. */
export const AVATAR_INVALID_MESSAGE = "Foto harus berformat WebP atau JPEG dan paling besar 80 KB.";

/** `COOLDOWN` (429) for a nickname or avatar change refused until `availableAt` (ARCHITECTURE §6). */
export function cooldownError(availableAt: Date): Response {
  return apiError("COOLDOWN", `Bisa diganti lagi pada ${formatWibLongDate(availableAt)}.`, {
    availableAt: availableAt.toISOString(),
  });
}
