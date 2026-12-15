import { Timestamp } from "firebase-admin/firestore";

import { getLevel, levelTotalReadings } from "@/content/levels";
import { newUserDoc, type UserDoc } from "@/lib/api/user-doc";
import { getAdmin } from "@/lib/firebase/admin";
import { MAX_RUN_MS, minRunMs } from "@/lib/game/run-validation";
import { EMPTY_STREAK, type Streak } from "@/lib/game/streak";

import { clearFirestore, signUpEmail, signUpGuest } from "../../../../tests/emu-helpers";
import { completeRun, POST as completePOST } from "./[runId]/complete/route";
import { POST as startPOST, startRun } from "./route";

const T0 = new Date("2026-12-12T03:00:00Z");
const LEVEL_1 = getLevel(1)!;

function startRequest(token: string | null, body: unknown): Request {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token !== null) headers.authorization = `Bearer ${token}`;
  return new Request("http://localhost/api/runs", { method: "POST", headers, body: JSON.stringify(body) });
}

function completeRequest(token: string, runId: string): Request {
  return new Request(`http://localhost/api/runs/${runId}/complete`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}` },
  });
}

async function start(token: string, levelId: number, now: Date): Promise<string> {
  const res = await startRun(startRequest(token, { levelId }), now);
  expect(res.status).toBe(200);
  const json = (await res.json()) as { runId: string };
  return json.runId;
}

function complete(token: string, runId: string, now: Date): Promise<Response> {
  return completeRun(completeRequest(token, runId), runId, now);
}

type CompleteBody = { streak: Streak; totalReadings: number; nextLevelUnlocked: boolean };

async function errorCode(res: Response): Promise<string> {
  const json = (await res.json()) as { error: { code: string; message: string } };
  expect(typeof json.error.message).toBe("string");
  return json.error.code;
}

async function readUser(uid: string): Promise<UserDoc | undefined> {
  const snap = await getAdmin().db.doc(`users/${uid}`).get();
  return snap.data() as UserDoc | undefined;
}

async function seedUser(uid: string, isGuest: boolean, completedIds: number[], extra: Partial<UserDoc> = {}) {
  const ts = Timestamp.fromDate(T0);
  const levels: UserDoc["levels"] = {};
  for (const id of completedIds) {
    levels[String(id)] = { firstCompletedAt: ts, lastCompletedAt: ts, timesCompleted: 1 };
  }
  await getAdmin().db.doc(`users/${uid}`).set({ ...newUserDoc(isGuest, T0), levels, ...extra });
}

function after(start: Date, ms: number): Date {
  return new Date(start.getTime() + ms);
}

beforeEach(async () => {
  await clearFirestore();
});

describe("POST /api/runs and /api/runs/{runId}/complete", () => {
  it("rejects missing or bad token with 401 UNAUTHENTICATED", async () => {
    const missing = await startRun(startRequest(null, { levelId: 1 }), T0);
    expect(missing.status).toBe(401);
    expect(await errorCode(missing)).toBe("UNAUTHENTICATED");

    const bad = await startRun(startRequest("not-a-token", { levelId: 1 }), T0);
    expect(bad.status).toBe(401);
    expect(await errorCode(bad)).toBe("UNAUTHENTICATED");

    const badComplete = await complete("not-a-token", crypto.randomUUID(), T0);
    expect(badComplete.status).toBe(401);
    expect(await errorCode(badComplete)).toBe("UNAUTHENTICATED");
  });

  it("rejects levelId that is not an integer 1..20 with 400 INVALID_REQUEST", async () => {
    const { idToken } = await signUpGuest();
    for (const body of [{ levelId: 0 }, { levelId: 21 }, { levelId: 1.5 }, { levelId: "1" }, {}, null]) {
      const res = await startRun(startRequest(idToken, body), T0);
      expect(res.status).toBe(400);
      expect(await errorCode(res)).toBe("INVALID_REQUEST");
    }
  });

  it("creates the user doc lazily on first run", async () => {
    const { uid, idToken } = await signUpGuest();
    expect(await readUser(uid)).toBeUndefined();

    const runId = await start(idToken, 1, T0);

    const user = await readUser(uid);
    expect(user?.isAnonymous).toBe(true);
    expect(user?.streak).toEqual(EMPTY_STREAK);
    expect(user?.totalReadings).toBe(0);
    expect(user?.activeRun?.levelId).toBe(1);
    expect(user?.activeRun?.runId).toBe(runId);
    expect(user?.activeRun?.startedAt.toMillis()).toBe(T0.getTime());
  });

  it("guest gets TRIAL_LIMIT for level 4", async () => {
    const { uid, idToken } = await signUpGuest();
    await seedUser(uid, true, [1, 2, 3]);

    const res = await startRun(startRequest(idToken, { levelId: 4 }), T0);

    expect(res.status).toBe(403);
    expect(await errorCode(res)).toBe("TRIAL_LIMIT");
    expect((await readUser(uid))?.activeRun).toBeNull();
  });

  it("LEVEL_LOCKED for level 2 when level 1 not completed", async () => {
    const { uid, idToken } = await signUpGuest();

    const res = await startRun(startRequest(idToken, { levelId: 2 }), T0);

    expect(res.status).toBe(403);
    expect(await errorCode(res)).toBe("LEVEL_LOCKED");
    expect((await readUser(uid))?.activeRun ?? null).toBeNull();
  });

  it("email user can start level 4 after 1-3", async () => {
    const { uid, idToken } = await signUpEmail(`${crypto.randomUUID()}@contoh.test`);
    await seedUser(uid, false, [1, 2, 3]);

    const runId = await start(idToken, 4, T0);

    expect((await readUser(uid))?.activeRun?.runId).toBe(runId);
  });

  it("complete before minRunMs gives 422 TOO_FAST and keeps activeRun", async () => {
    const { uid, idToken } = await signUpGuest();
    const runId = await start(idToken, 1, T0);

    const res = await complete(idToken, runId, after(T0, minRunMs(LEVEL_1) - 1));

    expect(res.status).toBe(422);
    expect(await errorCode(res)).toBe("TOO_FAST");
    const user = await readUser(uid);
    expect(user?.activeRun?.runId).toBe(runId);
    expect(user?.totalReadings).toBe(0);
  });

  it("complete updates levels, totalReadings, streak and clears activeRun", async () => {
    const { uid, idToken } = await signUpGuest();
    const runId = await start(idToken, 1, T0);
    const now = after(T0, minRunMs(LEVEL_1));

    const res = await complete(idToken, runId, now);

    expect(res.status).toBe(200);
    const body = (await res.json()) as CompleteBody;
    expect(body.totalReadings).toBe(levelTotalReadings(LEVEL_1));
    expect(body.streak.current).toBe(1);
    expect(body.nextLevelUnlocked).toBe(true);

    const user = await readUser(uid);
    expect(user?.totalReadings).toBe(levelTotalReadings(LEVEL_1));
    expect(user?.levels["1"].timesCompleted).toBe(1);
    expect(user?.levels["1"].firstCompletedAt.toMillis()).toBe(now.getTime());
    expect(user?.levels["1"].lastCompletedAt.toMillis()).toBe(now.getTime());
    expect(user?.streak).toEqual({ current: 1, best: 1, lastActiveDate: "2026-12-12", since: "2026-12-12" });
    expect(user?.activeRun).toBeNull();
  });

  it("repeat complete with the same runId returns the same result and counts once", async () => {
    const { uid, idToken } = await signUpGuest();
    const runId = await start(idToken, 1, T0);
    const now = after(T0, minRunMs(LEVEL_1));
    const first = await complete(idToken, runId, now);
    expect(first.status).toBe(200);
    const firstBody = (await first.json()) as CompleteBody;
    const stored = await readUser(uid);

    // A day later in WIB: the repeat must not touch the streak or count the level again.
    const again = await complete(idToken, runId, after(now, 24 * 60 * 60 * 1000));

    expect(again.status).toBe(200);
    expect((await again.json()) as CompleteBody).toEqual(firstBody);
    const user = await readUser(uid);
    expect(user?.totalReadings).toBe(levelTotalReadings(LEVEL_1));
    expect(user?.levels["1"].timesCompleted).toBe(1);
    expect(user?.streak).toEqual(stored?.streak);
    expect(user?.updatedAt.toMillis()).toBe(now.getTime());
    expect(user?.lastCompletedRun).toEqual({ runId, result: firstBody });
  });

  it("keeps only the latest completed run: an older or unknown runId after that is RUN_NOT_FOUND", async () => {
    const { uid, idToken } = await signUpGuest();
    const firstRun = await start(idToken, 1, T0);
    const firstEnd = after(T0, minRunMs(LEVEL_1));
    expect((await complete(idToken, firstRun, firstEnd)).status).toBe(200);
    const secondRun = await start(idToken, 1, after(firstEnd, 1000));
    const secondEnd = after(firstEnd, 1000 + minRunMs(LEVEL_1));
    expect((await complete(idToken, secondRun, secondEnd)).status).toBe(200);

    const stale = await complete(idToken, firstRun, after(secondEnd, 1000));
    expect(stale.status).toBe(404);
    expect(await errorCode(stale)).toBe("RUN_NOT_FOUND");
    const unknown = await complete(idToken, crypto.randomUUID(), after(secondEnd, 2000));
    expect(unknown.status).toBe(404);
    expect(await errorCode(unknown)).toBe("RUN_NOT_FOUND");

    const user = await readUser(uid);
    expect(user?.levels["1"].timesCompleted).toBe(2);
    expect(user?.totalReadings).toBe(2 * levelTotalReadings(LEVEL_1));
    expect(user?.lastCompletedRun?.runId).toBe(secondRun);
  });

  it("rejects a runId that is not a UUID with 400 INVALID_REQUEST", async () => {
    const { idToken } = await signUpGuest();
    await start(idToken, 1, T0);

    const res = await complete(idToken, "not-a-uuid", after(T0, minRunMs(LEVEL_1)));

    expect(res.status).toBe(400);
    expect(await errorCode(res)).toBe("INVALID_REQUEST");
  });

  it("the exported POST handlers use the server clock and read runId from the params promise", async () => {
    const { uid, idToken } = await signUpGuest();
    const started = await startPOST(startRequest(idToken, { levelId: 1 }));
    expect(started.status).toBe(200);
    const { runId } = (await started.json()) as { runId: string };
    expect((await readUser(uid))?.activeRun?.runId).toBe(runId);

    // Straight after the start (server clock): the run is found, and is too fast.
    const res = await completePOST(completeRequest(idToken, runId), { params: Promise.resolve({ runId }) });
    expect(res.status).toBe(422);
    expect(await errorCode(res)).toBe("TOO_FAST");

    const bad = await completePOST(completeRequest(idToken, "x"), { params: Promise.resolve({ runId: "x" }) });
    expect(bad.status).toBe(400);
    expect(await errorCode(bad)).toBe("INVALID_REQUEST");
  });

  it("old runId after a new run started gives RUN_NOT_FOUND", async () => {
    const { uid, idToken } = await signUpGuest();
    const oldRunId = await start(idToken, 1, T0);
    const newRunId = await start(idToken, 1, after(T0, 1000));

    const res = await complete(idToken, oldRunId, after(T0, minRunMs(LEVEL_1) + 5000));

    expect(res.status).toBe(404);
    expect(await errorCode(res)).toBe("RUN_NOT_FOUND");
    const user = await readUser(uid);
    expect(user?.activeRun?.runId).toBe(newRunId);
    expect(user?.totalReadings).toBe(0);
  });

  it("complete after 3 hours gives RUN_NOT_FOUND", async () => {
    const { uid, idToken } = await signUpGuest();
    const runId = await start(idToken, 1, T0);

    const res = await complete(idToken, runId, after(T0, MAX_RUN_MS + 1));

    expect(res.status).toBe(404);
    expect(await errorCode(res)).toBe("RUN_NOT_FOUND");
    const user = await readUser(uid);
    expect(user?.totalReadings).toBe(0);
    expect(user?.levels).toEqual({});
    expect(user?.streak).toEqual(EMPTY_STREAK);
  });

  it("streak increases across WIB midnight", async () => {
    const { idToken } = await signUpGuest();
    const firstEnd = new Date("2026-12-12T16:59:00Z"); // 23.59 WIB, 12 Dec
    const firstStart = after(firstEnd, -minRunMs(LEVEL_1));
    const firstRun = await start(idToken, 1, firstStart);
    expect((await complete(idToken, firstRun, firstEnd)).status).toBe(200);

    const secondEnd = new Date("2026-12-12T17:01:00Z"); // 00.01 WIB, 13 Dec
    const secondStart = after(secondEnd, -minRunMs(LEVEL_1));
    const secondRun = await start(idToken, 1, secondStart);
    const res = await complete(idToken, secondRun, secondEnd);

    expect(res.status).toBe(200);
    const body = (await res.json()) as CompleteBody;
    expect(body.streak.current).toBe(2);
    expect(body.streak.lastActiveDate).toBe("2026-12-13");
    expect(body.streak.since).toBe("2026-12-12");
  });

  it("guest completing level 3 gets nextLevelUnlocked false", async () => {
    const { uid, idToken } = await signUpGuest();
    await seedUser(uid, true, [1, 2]);
    const runId = await start(idToken, 3, T0);

    const res = await complete(idToken, runId, after(T0, minRunMs(getLevel(3)!)));

    expect(res.status).toBe(200);
    expect(((await res.json()) as CompleteBody).nextLevelUnlocked).toBe(false);
  });

  it("registered user with nickname gets a leaderboard doc on complete", async () => {
    const { uid, idToken } = await signUpEmail(`${crypto.randomUUID()}@contoh.test`);
    await seedUser(uid, false, [], { nickname: "Hamba Allah", nicknameLower: "hamba allah", hideFromLeaderboard: false });
    const runId = await start(idToken, 1, T0);
    const now = after(T0, minRunMs(LEVEL_1));

    expect((await complete(idToken, runId, now)).status).toBe(200);

    const board = (await getAdmin().db.doc(`leaderboard/${uid}`).get()).data();
    expect(board?.currentStreak).toBe(1);
    expect(board?.bestStreak).toBe(1);
    expect(board?.nickname).toBe("Hamba Allah");
    expect(board?.totalReadings).toBe(levelTotalReadings(LEVEL_1));
    expect(board?.lastActiveDate).toBe("2026-12-12");
    expect(board?.streakSince).toBe("2026-12-12");
    // Nothing on the public row tells the time of day the level was finished.
    expect(Object.keys(board ?? {}).sort()).toEqual(["bestStreak", "currentStreak", "lastActiveDate", "nickname", "streakSince", "totalReadings"]);
  });

  it("guest never gets a leaderboard doc", async () => {
    const { uid, idToken } = await signUpGuest();
    const runId = await start(idToken, 1, T0);

    expect((await complete(idToken, runId, after(T0, minRunMs(LEVEL_1)))).status).toBe(200);

    expect((await getAdmin().db.doc(`leaderboard/${uid}`).get()).exists).toBe(false);
  });
});
