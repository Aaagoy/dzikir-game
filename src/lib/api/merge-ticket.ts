import "server-only";

import { type Timestamp } from "firebase-admin/firestore";

/** How long a merge ticket stays valid. */
export const MERGE_TICKET_TTL_MS = 10 * 60 * 1000;

/** `mergeTickets/{ticketId}` document (ARCHITECTURE §5.1). */
export type MergeTicket = { guestUid: string; createdAt: Timestamp; expiresAt: Timestamp; used: boolean };
