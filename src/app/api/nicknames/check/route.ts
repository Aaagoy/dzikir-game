import { connection } from "next/server";
import { z } from "zod";

import { verifyRequest } from "@/lib/api/auth";
import { apiError, logRouteError } from "@/lib/api/errors";
import { getAdmin } from "@/lib/firebase/admin";
import { validateNickname } from "@/lib/game/nickname";

// Node.js runtime is the default; `export const runtime` is not allowed with `cacheComponents` (Next 16).

const Query = z.string().max(100);

type CheckResponse = { available: boolean; reason?: "FORMAT" | "BLOCKED" | "TAKEN" };

/**
 * Whether nickname `?n=` could be registered right now. Informational only: `register` decides for real. A nickname
 * the caller already owns counts as available. `now` is unused but kept for the shared route signature.
 */
export async function checkNickname(req: Request, now: Date): Promise<Response> {
  void now;
  try {
    const user = await verifyRequest(req);
    if (!user) return apiError("UNAUTHENTICATED", "Sesi tidak valid. Muat ulang halaman lalu coba lagi.");

    const parsed = Query.safeParse(new URL(req.url).searchParams.get("n"));
    if (!parsed.success) return apiError("INVALID_REQUEST", "Permintaan tidak valid.");

    const result = validateNickname(parsed.data);
    if (!result.ok) return Response.json({ available: false, reason: result.reason } satisfies CheckResponse);

    const snap = await getAdmin().db.collection("nicknames").doc(result.lower).get();
    const owner = snap.exists ? (snap.data() as { uid: string }).uid : null;
    const body: CheckResponse = owner === null || owner === user.uid ? { available: true } : { available: false, reason: "TAKEN" };
    return Response.json(body);
  } catch (err) {
    logRouteError("GET /api/nicknames/check", err);
    return apiError("INTERNAL", "Terjadi kesalahan di server. Coba lagi sebentar lagi.");
  }
}

export async function GET(req: Request): Promise<Response> {
  // With Cache Components a GET handler is prerendered at build time unless it waits for a request. Wait here,
  // outside checkNickname's try/catch, so the prerender bail-out is not caught and logged as an INTERNAL error.
  await connection();
  return checkNickname(req, new Date());
}
