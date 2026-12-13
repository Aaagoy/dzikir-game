export type ApiError = { code: string; message: string; availableAt?: string };
export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

const NETWORK_ERROR: ApiError = { code: "NETWORK", message: "Tidak ada koneksi. Coba lagi." };
const INTERNAL_ERROR: ApiError = { code: "INTERNAL", message: "Terjadi gangguan. Coba lagi." };

function isApiError(value: unknown): value is ApiError {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.code === "string" && typeof v.message === "string";
}

/** POSTs JSON to our own API with the Firebase ID token. Never throws. */
export async function apiPost<T>(path: string, body: unknown, idToken: string): Promise<ApiResult<T>> {
  let init: RequestInit;
  try {
    init = {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
      body: JSON.stringify(body),
    };
  } catch {
    return { ok: false, error: INTERNAL_ERROR }; // body that cannot be serialised (a bug, not the network)
  }
  return send<T>(path, init);
}

/** GETs JSON from our own API with the Firebase ID token. Never throws. */
export async function apiGet<T>(path: string, idToken: string): Promise<ApiResult<T>> {
  return send<T>(path, { method: "GET", headers: { Authorization: `Bearer ${idToken}` } });
}

async function send<T>(path: string, init: RequestInit): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(path, init);
  } catch {
    return { ok: false, error: NETWORK_ERROR };
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    return response.ok ? { ok: false, error: NETWORK_ERROR } : { ok: false, error: INTERNAL_ERROR };
  }

  if (response.ok) return { ok: true, data: json as T };
  const error = typeof json === "object" && json !== null ? (json as { error?: unknown }).error : undefined;
  return { ok: false, error: isApiError(error) ? error : INTERNAL_ERROR };
}
