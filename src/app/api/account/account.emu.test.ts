import { Timestamp } from "firebase-admin/firestore";

import { newUserDoc, type UserDoc } from "@/lib/api/user-doc";
import { getAdmin } from "@/lib/firebase/admin";
import { type Streak } from "@/lib/game/streak";

import {
  authTimeOf,
  clearFirestore,
  linkGuestToEmail,
  signInEmail,
  signUpEmail,
  signUpGuest,
} from "../../../../tests/emu-helpers";
import { checkNickname } from "../nicknames/check/route";
import { deleteAccount } from "./delete/route";
import { mergeAccount } from "./merge/route";
import { createMergeTicket } from "./merge-ticket/route";
import { registerAccount } from "./register/route";

/** 2026-12-12 10.00 WIB. */
const T0 = new Date("2026-12-12T03:00:00Z");
const MINUTE = 60 * 1000;

function post(path: string, token: string | null, body?: unknown): Request {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token !== null) headers.authorization = `Bearer ${token}`;
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function checkRequest(token: string | null, n: string): Request {
  const headers: Record<string, string> = {};
  if (token !== null) headers.authorization = `Bearer ${token}`;
  return new Request(`http://localhost/api/nicknames/check?n=${encodeURIComponent(n)}`, { headers });
}

const register = (token: string, nickname: unknown, now = T0) =>
  registerAccount(post("/api/account/register", token, { nickname }), now);
const ticket = (token: string, now = T0) => createMergeTicket(post("/api/account/merge-ticket", token), now);
const merge = (token: string, ticketId: unknown, now = T0) =>
  mergeAccount(post("/api/account/merge", token, { ticketId }), now);
const remove = (token: string, confirm: unknown, now: Date) =>
  deleteAccount(post("/api/account/delete", token, { confirm }), now);

async function errorOf(res: Response): Promise<{ code: string; message: string }> {
  const json = (await res.json()) as { error: { code: string; message: string } };
  return json.error;
}

async function readDoc(path: string): Promise<Record<string, unknown> | undefined> {
  return (await getAdmin().db.doc(path).get()).data();
}

async function readUser(uid: string): Promise<UserDoc | undefined> {
  return (await readDoc(`users/${uid}`)) as UserDoc | undefined;
}

async function seedUser(uid: string, isGuest: boolean, extra: Partial<UserDoc> = {}): Promise<void> {
  await getAdmin().db.doc(`users/${uid}`).set({ ...newUserDoc(isGuest, T0), ...extra });
}

async function authUserExists(uid: string): Promise<boolean> {
  try {
    await getAdmin().auth.getUser(uid);
    return true;
  } catch (err) {
    if ((err as { code?: string }).code === "auth/user-not-found") return false;
    throw err;
  }
}

async function newTicket(guestToken: string, now = T0): Promise<string> {
  const res = await ticket(guestToken, now);
  expect(res.status).toBe(200);
  return ((await res.json()) as { ticketId: string }).ticketId;
}

const email = () => `${crypto.randomUUID()}@contoh.test`;

const level = (day: string, times: number) => {
  const ts = Timestamp.fromDate(new Date(`${day}T03:00:00Z`));
  return { firstCompletedAt: ts, lastCompletedAt: ts, timesCompleted: times };
};

beforeEach(async () => {
  await clearFirestore();
});

describe("GET /api/nicknames/check", () => {
  it("check: format, blocked, taken (case-insensitive), available", async () => {
    const { idToken } = await signUpGuest();
    await getAdmin().db.doc("nicknames/zahra").set({ uid: "someone-else", createdAt: Timestamp.fromDate(T0) });

    const answer = async (n: string) => {
      const res = await checkNickname(checkRequest(idToken, n), T0);
      expect(res.status).toBe(200);
      return res.json();
    };

    expect(await answer("ab")).toEqual({ available: false, reason: "FORMAT" });
    expect(await answer("Zahra!")).toEqual({ available: false, reason: "FORMAT" });
    expect(await answer("fuck")).toEqual({ available: false, reason: "BLOCKED" });
    expect(await answer("ZAHRA")).toEqual({ available: false, reason: "TAKEN" });
    expect(await answer("  Zahra  ")).toEqual({ available: false, reason: "TAKEN" });
    expect(await answer("Zahra Putri")).toEqual({ available: true });

    const noToken = await checkNickname(checkRequest(null, "Zahra"), T0);
    expect(noToken.status).toBe(401);
    expect((await errorOf(noToken)).code).toBe("UNAUTHENTICATED");

    const missing = await checkNickname(
      new Request("http://localhost/api/nicknames/check", { headers: { authorization: `Bearer ${idToken}` } }),
      T0,
    );
    expect(missing.status).toBe(400);
    expect((await errorOf(missing)).code).toBe("INVALID_REQUEST");
  });
});

describe("POST /api/account/register", () => {
  it("register: guest token gets NOT_REGISTERED", async () => {
    const { uid, idToken } = await signUpGuest();

    const res = await register(idToken, "Zahra");

    expect(res.status).toBe(403);
    expect(await errorOf(res)).toEqual({ code: "NOT_REGISTERED", message: "Fitur ini hanya untuk pemain terdaftar." });
    expect(await readDoc("nicknames/zahra")).toBeUndefined();
    expect(await readUser(uid)).toBeUndefined();
  });

  it("register: invalid or blocked nickname is NICKNAME_INVALID", async () => {
    const { idToken } = await signUpEmail(email());

    const format = await register(idToken, "ab");
    expect(format.status).toBe(400);
    expect(await errorOf(format)).toEqual({
      code: "NICKNAME_INVALID",
      message: "Nickname 3–20 karakter: huruf, angka, spasi, atau _.",
    });

    const blocked = await register(idToken, "fuck");
    expect(blocked.status).toBe(400);
    expect(await errorOf(blocked)).toEqual({ code: "NICKNAME_INVALID", message: "Nickname ini tidak bisa dipakai." });

    const notString = await register(idToken, 42);
    expect(notString.status).toBe(400);
    expect((await errorOf(notString)).code).toBe("INVALID_REQUEST");
  });

  it("register: sets nickname, isAnonymous false and creates leaderboard doc", async () => {
    const { uid, idToken } = await signUpEmail(email());
    const streak: Streak = { current: 2, best: 4, lastActiveDate: "2026-12-12", since: "2026-12-11" };
    // A linked guest keeps its uid, so its old doc still says isAnonymous: true.
    await seedUser(uid, true, { totalReadings: 99, streak, theme: "malam", levels: { "1": level("2026-12-11", 1) } });

    const res = await register(idToken, "  Zahra   Putri ");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ nickname: "Zahra Putri" });
    const user = await readUser(uid);
    expect(user?.isAnonymous).toBe(false);
    expect(user?.nickname).toBe("Zahra Putri");
    expect(user?.nicknameLower).toBe("zahra putri");
    expect(user?.nicknameChangedAt).toBeNull();
    expect(user?.totalReadings).toBe(99);
    expect(user?.theme).toBe("malam");
    expect(user?.levels["1"]?.timesCompleted).toBe(1);
    expect(user?.updatedAt.toMillis()).toBe(T0.getTime());

    expect((await readDoc("nicknames/zahra putri"))?.uid).toBe(uid);
    const board = await readDoc(`leaderboard/${uid}`);
    expect(board).toEqual({
      nickname: "Zahra Putri",
      currentStreak: 2,
      bestStreak: 4,
      totalReadings: 99,
      lastActiveDate: "2026-12-12",
      streakSince: "2026-12-11",
    });
  });

  it("register: creates the user doc lazily when it does not exist", async () => {
    const { uid, idToken } = await signUpEmail(email());

    const res = await register(idToken, "Zahra");

    expect(res.status).toBe(200);
    const user = await readUser(uid);
    expect(user?.isAnonymous).toBe(false);
    expect(user?.nickname).toBe("Zahra");
    expect(user?.totalReadings).toBe(0);
    expect((await readDoc(`leaderboard/${uid}`))?.currentStreak).toBe(0);
  });

  it("register: same nickname twice is idempotent; another nickname is INVALID_REQUEST", async () => {
    const { uid, idToken } = await signUpEmail(email());
    expect((await register(idToken, "Zahra")).status).toBe(200);
    const before = await readUser(uid);

    const again = await register(idToken, "Zahra", new Date(T0.getTime() + MINUTE));
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual({ nickname: "Zahra" });
    expect(await readUser(uid)).toEqual(before);

    const other = await register(idToken, "Fatimah");
    expect(other.status).toBe(400);
    expect(await errorOf(other)).toEqual({ code: "INVALID_REQUEST", message: "Ganti nickname lewat halaman Profil." });
    expect(await readDoc("nicknames/fatimah")).toBeUndefined();
    expect((await readUser(uid))?.nickname).toBe("Zahra");
  });

  it("register: nickname owned by someone else is NICKNAME_TAKEN", async () => {
    const a = await signUpEmail(email());
    const b = await signUpEmail(email());
    expect((await register(a.idToken, "Zahra")).status).toBe(200);

    const res = await register(b.idToken, "ZAHRA");

    expect(res.status).toBe(409);
    expect(await errorOf(res)).toEqual({ code: "NICKNAME_TAKEN", message: "Nickname ini sudah dipakai. Coba yang lain." });
    expect((await readDoc("nicknames/zahra"))?.uid).toBe(a.uid);
    expect((await readUser(b.uid))?.nickname ?? null).toBeNull();
    expect(await readDoc(`leaderboard/${b.uid}`)).toBeUndefined();
  });

  it("register race: exactly one wins", async () => {
    const a = await signUpEmail(email());
    const b = await signUpEmail(email());

    const [ra, rb] = await Promise.all([register(a.idToken, "Zahra"), register(b.idToken, "zahra")]);

    const statuses = [ra.status, rb.status].sort();
    expect(statuses).toEqual([200, 409]);
    const [winner, loser] = ra.status === 200 ? [a, b] : [b, a];
    const lost = ra.status === 200 ? rb : ra;
    expect((await errorOf(lost)).code).toBe("NICKNAME_TAKEN");

    expect((await readDoc("nicknames/zahra"))?.uid).toBe(winner.uid);
    expect((await readUser(winner.uid))?.nicknameLower).toBe("zahra");
    expect(await readDoc(`leaderboard/${winner.uid}`)).toBeDefined();
    expect((await readUser(loser.uid))?.nickname ?? null).toBeNull();
    expect(await readDoc(`leaderboard/${loser.uid}`)).toBeUndefined();
  });

  it("register: hidden player gets no leaderboard doc", async () => {
    const { uid, idToken } = await signUpEmail(email());
    await seedUser(uid, false, { hideFromLeaderboard: true });

    const res = await register(idToken, "Zahra");

    expect(res.status).toBe(200);
    expect((await readUser(uid))?.nickname).toBe("Zahra");
    expect(await readDoc(`leaderboard/${uid}`)).toBeUndefined();
  });
});

describe("POST /api/account/merge-ticket and /api/account/merge", () => {
  it("merge-ticket: only for guests", async () => {
    const registered = await signUpEmail(email());
    const refused = await ticket(registered.idToken);
    expect(refused.status).toBe(400);
    expect((await errorOf(refused)).code).toBe("INVALID_REQUEST");

    const noToken = await createMergeTicket(post("/api/account/merge-ticket", null), T0);
    expect(noToken.status).toBe(401);

    const guest = await signUpGuest();
    const ticketId = await newTicket(guest.idToken);
    expect(ticketId).toMatch(/^[0-9a-f-]{36}$/);
    const doc = await readDoc(`mergeTickets/${ticketId}`);
    expect(doc).toEqual({
      guestUid: guest.uid,
      createdAt: Timestamp.fromDate(T0),
      expiresAt: Timestamp.fromDate(new Date(T0.getTime() + 10 * MINUTE)),
      used: false,
    });
  });

  it("merge: sums progress, extends streak 30+1 = 31, deletes guest doc and guest auth user, marks ticket used", async () => {
    const target = await signUpEmail(email());
    const guest = await signUpGuest();
    expect((await register(target.idToken, "Zahra")).status).toBe(200);
    await getAdmin()
      .db.doc(`users/${target.uid}`)
      .update({
        theme: "malam",
        totalReadings: 3000,
        streak: { current: 30, best: 30, lastActiveDate: "2026-12-11", since: "2026-11-12" },
        levels: { "1": level("2026-11-12", 5), "2": level("2026-11-20", 1) },
      });
    const guestRun = { runId: crypto.randomUUID(), levelId: 3, startedAt: Timestamp.fromDate(T0) };
    await seedUser(guest.uid, true, {
      theme: "arcade",
      totalReadings: 100,
      streak: { current: 1, best: 1, lastActiveDate: "2026-12-12", since: "2026-12-12" },
      levels: { "1": { ...level("2026-12-12", 2), firstCompletedAt: Timestamp.fromDate(new Date("2026-11-01T00:00:00Z")) } },
      activeRun: guestRun,
    });
    const ticketId = await newTicket(guest.idToken);
    const now = new Date(T0.getTime() + MINUTE);

    const res = await merge(target.idToken, ticketId, now);

    expect(res.status).toBe(200);
    const merged = { current: 31, best: 31, lastActiveDate: "2026-12-12", since: "2026-11-12" };
    expect(await res.json()).toEqual({ merged: true, streak: merged, totalReadings: 3100 });

    const user = await readUser(target.uid);
    expect(user?.streak).toEqual(merged);
    expect(user?.totalReadings).toBe(3100);
    expect(user?.theme).toBe("malam");
    expect(user?.nickname).toBe("Zahra");
    expect(user?.activeRun).toBeNull();
    expect(user?.levels["1"]).toEqual({
      firstCompletedAt: Timestamp.fromDate(new Date("2026-11-01T00:00:00Z")),
      lastCompletedAt: Timestamp.fromDate(new Date("2026-12-12T03:00:00Z")),
      timesCompleted: 7,
    });
    expect(user?.levels["2"]?.timesCompleted).toBe(1);
    expect(user?.updatedAt.toMillis()).toBe(now.getTime());

    const board = await readDoc(`leaderboard/${target.uid}`);
    expect(board?.currentStreak).toBe(31);
    expect(board?.bestStreak).toBe(31);
    expect(board?.totalReadings).toBe(3100);
    expect(board?.streakSince).toBe("2026-11-12");
    expect(Object.keys(board ?? {}).sort()).toEqual(["bestStreak", "currentStreak", "lastActiveDate", "nickname", "streakSince", "totalReadings"]);

    expect(await readUser(guest.uid)).toBeUndefined();
    expect((await readDoc(`mergeTickets/${ticketId}`))?.used).toBe(true);
    expect(await authUserExists(guest.uid)).toBe(false);
    expect(await authUserExists(target.uid)).toBe(true);
  });

  it("merge: creates the target doc lazily when the account has none", async () => {
    const target = await signUpEmail(email());
    const guest = await signUpGuest();
    await seedUser(guest.uid, true, {
      totalReadings: 33,
      streak: { current: 1, best: 1, lastActiveDate: "2026-12-12", since: "2026-12-12" },
      levels: { "1": level("2026-12-12", 1) },
    });
    const ticketId = await newTicket(guest.idToken);

    const res = await merge(target.idToken, ticketId);

    expect(res.status).toBe(200);
    const user = await readUser(target.uid);
    expect(user?.isAnonymous).toBe(false);
    expect(user?.totalReadings).toBe(33);
    expect(user?.levels["1"]?.timesCompleted).toBe(1);
    expect(user?.theme).toBe("auto");
    // No nickname yet: still no leaderboard row.
    expect(await readDoc(`leaderboard/${target.uid}`)).toBeUndefined();
  });

  it("merge: reused, expired (now = expiresAt), own-uid and non-anonymous-guest tickets are MERGE_TICKET_INVALID and change nothing", async () => {
    const targetEmail = email();
    const target = await signUpEmail(targetEmail);
    expect((await register(target.idToken, "Zahra")).status).toBe(200);
    await getAdmin().db.doc(`users/${target.uid}`).update({ totalReadings: 500 });

    const snapshot = async (paths: string[]) => Promise.all(paths.map((p) => readDoc(p)));
    const expectInvalid = async (res: Response) => {
      expect(res.status).toBe(400);
      expect(await errorOf(res)).toEqual({
        code: "MERGE_TICKET_INVALID",
        message: "Penggabungan progres tidak berlaku lagi. Coba masuk sekali lagi.",
      });
    };

    // Reused: a second merge of a used ticket.
    const g1 = await signUpGuest();
    await seedUser(g1.uid, true, { totalReadings: 10, levels: { "1": level("2026-12-12", 1) } });
    const used = await newTicket(g1.idToken);
    expect((await merge(target.idToken, used)).status).toBe(200);
    const g1b = await signUpGuest();
    await seedUser(g1b.uid, true, { totalReadings: 10 });
    const paths1 = [`users/${target.uid}`, `leaderboard/${target.uid}`, `mergeTickets/${used}`];
    const before1 = await snapshot(paths1);
    await expectInvalid(await merge(target.idToken, used, new Date(T0.getTime() + 2 * MINUTE)));
    expect(await snapshot(paths1)).toEqual(before1);

    // Expired: now = expiresAt.
    const g2 = await signUpGuest();
    await seedUser(g2.uid, true, { totalReadings: 10 });
    const expired = await newTicket(g2.idToken);
    const paths2 = [`users/${target.uid}`, `leaderboard/${target.uid}`, `users/${g2.uid}`, `mergeTickets/${expired}`];
    const before2 = await snapshot(paths2);
    await expectInvalid(await merge(target.idToken, expired, new Date(T0.getTime() + 10 * MINUTE)));
    expect(await snapshot(paths2)).toEqual(before2);
    expect(await authUserExists(g2.uid)).toBe(true);

    // Own uid: a ticket whose guestUid is the caller (seeded directly; the API only issues tickets to guests).
    const own = crypto.randomUUID();
    await getAdmin()
      .db.doc(`mergeTickets/${own}`)
      .set({
        guestUid: target.uid,
        createdAt: Timestamp.fromDate(T0),
        expiresAt: Timestamp.fromDate(new Date(T0.getTime() + 10 * MINUTE)),
        used: false,
      });
    const paths3 = [`users/${target.uid}`, `leaderboard/${target.uid}`, `mergeTickets/${own}`];
    const before3 = await snapshot(paths3);
    await expectInvalid(await merge(target.idToken, own));
    expect(await snapshot(paths3)).toEqual(before3);
    expect(await authUserExists(target.uid)).toBe(true);

    // Non-anonymous guest: the guest got a ticket, then linked itself to email (now a permanent account).
    const g4 = await signUpGuest();
    await seedUser(g4.uid, true, { totalReadings: 10 });
    const linkedTicket = await newTicket(g4.idToken);
    await linkGuestToEmail(g4.idToken, email());
    const paths4 = [`users/${target.uid}`, `leaderboard/${target.uid}`, `users/${g4.uid}`, `mergeTickets/${linkedTicket}`];
    const before4 = await snapshot(paths4);
    await expectInvalid(await merge(target.idToken, linkedTicket));
    expect(await snapshot(paths4)).toEqual(before4);
    expect(await authUserExists(g4.uid)).toBe(true);

    // Unknown ticket id and a non-uuid body.
    await expectInvalid(await merge(target.idToken, crypto.randomUUID()));
    const bad = await merge(target.idToken, "not-a-uuid");
    expect(bad.status).toBe(400);
    expect((await errorOf(bad)).code).toBe("INVALID_REQUEST");

    // A guest token cannot merge.
    const g5 = await signUpGuest();
    const guestMerge = await merge(g5.idToken, crypto.randomUUID());
    expect(guestMerge.status).toBe(403);
    expect((await errorOf(guestMerge)).code).toBe("NOT_REGISTERED");

    // Sanity: a fresh sign-in token of the same account works with a valid ticket.
    const fresh = await signInEmail(targetEmail);
    const ok = await newTicket(g1b.idToken);
    expect((await merge(fresh.idToken, ok)).status).toBe(200);
  });

  it("merge: guest without a users doc just marks the ticket used", async () => {
    const target = await signUpEmail(email());
    expect((await register(target.idToken, "Zahra")).status).toBe(200);
    const guest = await signUpGuest();
    const ticketId = await newTicket(guest.idToken);
    const userBefore = await readUser(target.uid);
    const boardBefore = await readDoc(`leaderboard/${target.uid}`);

    const res = await merge(target.idToken, ticketId, new Date(T0.getTime() + MINUTE));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ merged: true, streak: userBefore?.streak, totalReadings: 0 });
    expect(await readUser(target.uid)).toEqual(userBefore);
    expect(await readDoc(`leaderboard/${target.uid}`)).toEqual(boardBefore);
    expect((await readDoc(`mergeTickets/${ticketId}`))?.used).toBe(true);
    // The abandoned anonymous Auth user is still cleaned up.
    expect(await authUserExists(guest.uid)).toBe(false);
  });
});

describe("POST /api/account/delete", () => {
  it("delete: wrong confirm is INVALID_REQUEST; authTime older than 5 min is REAUTH_REQUIRED", async () => {
    const guest = await signUpGuest();
    const guestRes = await remove(guest.idToken, "HAPUS", authTimeOf(guest.idToken));
    expect(guestRes.status).toBe(403);
    expect((await errorOf(guestRes)).code).toBe("NOT_REGISTERED");

    const { uid, idToken } = await signUpEmail(email());
    expect((await register(idToken, "Zahra")).status).toBe(200);
    const authTime = authTimeOf(idToken);

    for (const confirm of ["hapus", "", undefined, 1]) {
      const res = await remove(idToken, confirm, authTime);
      expect(res.status).toBe(400);
      expect((await errorOf(res)).code).toBe("INVALID_REQUEST");
    }

    const stale = await remove(idToken, "HAPUS", new Date(authTime.getTime() + 5 * MINUTE + 1));
    expect(stale.status).toBe(401);
    expect(await errorOf(stale)).toEqual({ code: "REAUTH_REQUIRED", message: "Masuk ulang dulu sebelum menghapus akun." });

    expect((await readUser(uid))?.nickname).toBe("Zahra");
    expect(await readDoc("nicknames/zahra")).toBeDefined();
    expect(await readDoc(`leaderboard/${uid}`)).toBeDefined();
    expect(await authUserExists(uid)).toBe(true);
  });

  it("delete: removes user, nickname and leaderboard docs and the auth user; nickname is free again", async () => {
    const { uid, idToken } = await signUpEmail(email());
    expect((await register(idToken, "Zahra")).status).toBe(200);

    // Exactly 5 minutes after sign-in is still fresh enough.
    const res = await remove(idToken, "HAPUS", new Date(authTimeOf(idToken).getTime() + 5 * MINUTE));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ deleted: true });
    expect(await readUser(uid)).toBeUndefined();
    expect(await readDoc("nicknames/zahra")).toBeUndefined();
    expect(await readDoc(`leaderboard/${uid}`)).toBeUndefined();
    expect(await authUserExists(uid)).toBe(false);

    const other = await signUpEmail(email());
    expect((await register(other.idToken, "zahra")).status).toBe(200);
  });
});
