import { Timestamp } from "firebase-admin/firestore";

import { verifyRequest } from "@/lib/api/auth";
import { apiError, logRouteError } from "@/lib/api/errors";
import { MERGE_TICKET_TTL_MS, type MergeTicket } from "@/lib/api/merge-ticket";
import { getAdmin } from "@/lib/firebase/admin";

// Node.js runtime is the default; `export const runtime` is not allowed with `cacheComponents` (Next 16).

/** Issues a merge ticket for the calling guest at `now`, so its progress can later be merged into an account. */
export async function createMergeTicket(req: Request, now: Date): Promise<Response> {
  try {
    const user = await verifyRequest(req);
    if (!user) return apiError("UNAUTHENTICATED", "Sesi tidak valid. Muat ulang halaman lalu coba lagi.");
    if (!user.isGuest) return apiError("INVALID_REQUEST", "Permintaan tidak valid.");

    const ticketId = crypto.randomUUID();
    const ticket: MergeTicket = {
      guestUid: user.uid,
      createdAt: Timestamp.fromDate(now),
      expiresAt: Timestamp.fromDate(new Date(now.getTime() + MERGE_TICKET_TTL_MS)),
      used: false,
    };
    await getAdmin().db.collection("mergeTickets").doc(ticketId).create(ticket);
    return Response.json({ ticketId });
  } catch (err) {
    logRouteError("POST /api/account/merge-ticket", err);
    return apiError("INTERNAL", "Terjadi kesalahan di server. Coba lagi sebentar lagi.");
  }
}

export async function POST(req: Request): Promise<Response> {
  return createMergeTicket(req, new Date());
}
