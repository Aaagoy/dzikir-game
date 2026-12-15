"use client";

import { useCallback } from "react";
import { apiPost, type ApiResult } from "@/lib/api/client";
import { useAuth } from "@/lib/firebase/auth-provider";

const NOT_CONNECTED = "Belum tersambung. Muat ulang halaman lalu coba lagi.";

/** `apiPost` with the current ID token. Never throws: a missing token is an error result too. */
export function useProfilePost(): <T>(path: string, body: unknown) => Promise<ApiResult<T>> {
  const { getIdToken } = useAuth();
  return useCallback(
    async <T,>(path: string, body: unknown): Promise<ApiResult<T>> => {
      let token: string;
      try {
        token = await getIdToken();
      } catch {
        return { ok: false, error: { code: "NETWORK", message: NOT_CONNECTED } };
      }
      return apiPost<T>(path, body, token);
    },
    [getIdToken],
  );
}

/** The `availableAt` of a COOLDOWN error as a Date, or null for any other error. */
export function cooldownUntil(error: { code: string; availableAt?: string }): Date | null {
  if (error.code !== "COOLDOWN" || !error.availableAt) return null;
  const date = new Date(error.availableAt);
  return Number.isNaN(date.getTime()) ? null : date;
}
