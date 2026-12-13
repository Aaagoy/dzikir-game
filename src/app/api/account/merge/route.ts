import { Timestamp } from "firebase-admin/firestore";
import { z } from "zod";

import { verifyRequest } from "@/lib/api/auth";
import { apiError, logRouteError } from "@/lib/api/errors";
import { leaderboardDocFor } from "@/lib/api/leaderboard-doc";
import { type MergeTicket } from "@/lib/api/merge-ticket";
import { newUserDoc, type UserDoc } from "@/lib/api/user-doc";
import { getAdmin } from "@/lib/firebase/admin";
import { mergeProgress, type MergeInput } from "@/lib/game/merge";
import { type Streak } from "@/lib/game/streak";

// Node.js runtime is the default; `export const runtime` is not allowed with `cacheComponents` (Next 16).

const MergeBody = z.object({ ticketId: z.uuid() });

type MergeResult = { kind: "ok"; streak: Streak; totalReadings: number } | { kind: "INVALID" };

function usable(ticket: MergeTicket | undefined, uid: string, now: Date): ticket is MergeTicket {
  return ticket !== undefined && !ticket.used && ticket.expiresAt.toMillis() > now.getTime() && ticket.guestUid !== uid;
}

/** Whether the guest's Auth user still exists and is still anonymous (no linked provider). */
async function stillAnonymous(guestUid: string): Promise<boolean> {
  try {
    return (await getAdmin().auth.getUser(guestUid)).providerData.length === 0;
  } catch (err) {
    if ((err as { code?: unknown }).code === "auth/user-not-found") return false;
    throw err;
  }
}

function toMergeInput(doc: UserDoc): MergeInput {
  const levels: MergeInput["levels"] = {};
  for (const [id, l] of Object.entries(doc.levels)) {
    levels[id] = {
      firstCompletedAt: l.firstCompletedAt.toDate(),
      lastCompletedAt: l.lastCompletedAt.toDate(),
      timesCompleted: l.timesCompleted,
    };
  }
  return { levels, totalReadings: doc.totalReadings, streak: doc.streak };
}

function toLevels(levels: MergeInput["levels"]): UserDoc["levels"] {
  const out: UserDoc["levels"] = {};
  for (const [id, l] of Object.entries(levels)) {
    out[id] = {
      firstCompletedAt: Timestamp.fromDate(l.firstCompletedAt),
      lastCompletedAt: Timestamp.fromDate(l.lastCompletedAt),
      timesCompleted: l.timesCompleted,
    };
  }
  return out;
}

/**
 * Merges the progress of the guest named by merge ticket `ticketId` into the caller's account at `now`: levels,
 * total readings and streak are combined, the guest doc is deleted and the ticket is marked used, in one transaction.
 * The account keeps its own theme, profile and runs; the guest's runs are dropped. The guest's Auth user is deleted
 * afterwards.
 */
export async function mergeAccount(req: Request, now: Date): Promise<Response> {
  try {
    const user = await verifyRequest(req);
    if (!user) return apiError("UNAUTHENTICATED", "Sesi tidak valid. Muat ulang halaman lalu coba lagi.");
    if (user.isGuest) return apiError("NOT_REGISTERED", "Fitur ini hanya untuk pemain terdaftar.");

    const parsed = MergeBody.safeParse(await req.json().catch(() => undefined));
    if (!parsed.success) return apiError("INVALID_REQUEST", "Permintaan tidak valid.");

    const invalid = () =>
      apiError("MERGE_TICKET_INVALID", "Penggabungan progres tidak berlaku lagi. Coba masuk sekali lagi.");

    const { db, auth } = getAdmin();
    const ticketRef = db.collection("mergeTickets").doc(parsed.data.ticketId);

    // The Auth check cannot run inside the transaction, so it runs first on the ticket as read now.
    const first = (await ticketRef.get()).data() as MergeTicket | undefined;
    if (!usable(first, user.uid, now) || !(await stillAnonymous(first.guestUid))) return invalid();
    const guestUid = first.guestUid;

    const userRef = db.collection("users").doc(user.uid);
    const guestRef = db.collection("users").doc(guestUid);
    const boardRef = db.collection("leaderboard").doc(user.uid);

    const result = await db.runTransaction(async (tx): Promise<MergeResult> => {
      const [ticketSnap, userSnap, guestSnap] = await Promise.all([tx.get(ticketRef), tx.get(userRef), tx.get(guestRef)]);
      const ticket = ticketSnap.data() as MergeTicket | undefined;
      if (!usable(ticket, user.uid, now) || ticket.guestUid !== guestUid) return { kind: "INVALID" };

      tx.update(ticketRef, { used: true });
      const target = userSnap.exists ? (userSnap.data() as UserDoc) : newUserDoc(false, now);
      if (!guestSnap.exists) return { kind: "ok", streak: target.streak, totalReadings: target.totalReadings };

      const merged = mergeProgress(toMergeInput(target), toMergeInput(guestSnap.data() as UserDoc));
      const fields = {
        levels: toLevels(merged.levels),
        totalReadings: merged.totalReadings,
        streak: merged.streak,
        updatedAt: Timestamp.fromDate(now),
      };
      const next: UserDoc = { ...target, ...fields };

      if (userSnap.exists) tx.update(userRef, fields);
      else tx.set(userRef, next);
      tx.delete(guestRef);
      const board = leaderboardDocFor(next, now);
      if (board) tx.set(boardRef, board);
      return { kind: "ok", streak: merged.streak, totalReadings: merged.totalReadings };
    });

    if (result.kind === "INVALID") return invalid();

    try {
      await auth.deleteUser(guestUid);
    } catch (err) {
      // The merge itself succeeded; a leftover anonymous Auth user holds no data.
      logRouteError("POST /api/account/merge (deleteUser)", err);
    }
    return Response.json({ merged: true, streak: result.streak, totalReadings: result.totalReadings });
  } catch (err) {
    logRouteError("POST /api/account/merge", err);
    return apiError("INTERNAL", "Terjadi kesalahan di server. Coba lagi sebentar lagi.");
  }
}

export async function POST(req: Request): Promise<Response> {
  return mergeAccount(req, new Date());
}
