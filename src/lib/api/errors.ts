export type ApiErrorCode =
  | "UNAUTHENTICATED"
  | "INVALID_REQUEST"
  | "TRIAL_LIMIT"
  | "LEVEL_LOCKED"
  | "RUN_NOT_FOUND"
  | "TOO_FAST"
  | "INTERNAL";

const STATUS: Record<ApiErrorCode, number> = {
  UNAUTHENTICATED: 401,
  INVALID_REQUEST: 400,
  TRIAL_LIMIT: 403,
  LEVEL_LOCKED: 403,
  RUN_NOT_FOUND: 404,
  TOO_FAST: 422,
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
