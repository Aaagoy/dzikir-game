import { Timestamp } from "firebase-admin/firestore";

import { newUserDoc, type UserDoc } from "@/lib/api/user-doc";
import { getAdmin } from "@/lib/firebase/admin";
import { type Streak } from "@/lib/game/streak";

import { clearFirestore } from "../../../../tests/emu-helpers";
import { resetStreaks } from "./reset-streaks/route";

/** 2026-12-12 00.05 WIB: today is 2026-12-12, yesterday 2026-12-11. */
const NOW = new Date("2026-12-11T17:05:00Z");
const SECRET = "rahasia-cron-uji";

function cronRequest(authorization: string | null): Request {
  const headers: Record<string, string> = {};
  if (authorization !== null) headers.authorization = authorization;
  return new Request("http://localhost/api/cron/reset-streaks", { headers });
}

const run = (authorization: string | null = `Bearer ${SECRET}`) => resetStreaks(cronRequest(authorization), NOW);

async function readDoc(path: string): Promise<Record<string, unknown> | undefined> {
  return (await getAdmin().db.doc(path).get()).data();
}

async function seedUser(uid: string, streak: Streak, opts: { isGuest?: boolean; board?: boolean } = {}): Promise<void> {
  const { db } = getAdmin();
  const user: UserDoc = { ...newUserDoc(opts.isGuest ?? false, NOW), streak, nickname: opts.isGuest ? null : uid };
  await db.doc(`users/${uid}`).set(user);
  if (opts.board) {
    await db.doc(`leaderboard/${uid}`).set({
      nickname: uid,
      currentStreak: streak.current,
      bestStreak: streak.best,
      totalReadings: 0,
      lastActiveDate: streak.lastActiveDate,
      streakSince: streak.since,
      updatedAt: Timestamp.fromDate(NOW),
    });
  }
}

let savedSecret: string | undefined;

beforeEach(async () => {
  savedSecret = process.env.CRON_SECRET;
  process.env.CRON_SECRET = SECRET;
  await clearFirestore();
});

afterEach(() => {
  if (savedSecret === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = savedSecret;
});

describe("GET /api/cron/reset-streaks", () => {
  it("cron: wrong or missing secret is 401", async () => {
    await seedUser("old", { current: 5, best: 5, lastActiveDate: "2026-12-01", since: "2026-11-27" });

    for (const header of [null, "", `Bearer ${SECRET}x`, `bearer ${SECRET}`, SECRET, "Bearer "]) {
      const res = await run(header);
      expect(res.status).toBe(401);
      expect(((await res.json()) as { error: { code: string } }).error.code).toBe("UNAUTHENTICATED");
    }

    process.env.CRON_SECRET = "";
    expect((await run("Bearer ")).status).toBe(401);
    expect((await run("Bearer")).status).toBe(401);
    delete process.env.CRON_SECRET;
    expect((await run("Bearer undefined")).status).toBe(401);
    expect((await run("Bearer ")).status).toBe(401);

    expect(((await readDoc("users/old")) as UserDoc).streak.current).toBe(5);
  });

  it("cron: resets only streaks older than yesterday, keeps best, also leaderboard", async () => {
    await seedUser("old", { current: 5, best: 9, lastActiveDate: "2026-12-10", since: "2026-12-06" }, { board: true });
    await seedUser("yesterday", { current: 3, best: 3, lastActiveDate: "2026-12-11", since: "2026-12-09" }, { board: true });
    await seedUser("today", { current: 2, best: 4, lastActiveDate: "2026-12-12", since: "2026-12-11" }, { board: true });
    await seedUser("guestOld", { current: 4, best: 4, lastActiveDate: "2026-12-01", since: "2026-11-28" }, { isGuest: true });
    await seedUser("alreadyZero", { current: 0, best: 7, lastActiveDate: "2026-11-01", since: "2026-10-26" }, { board: true });
    await seedUser("never", { current: 0, best: 0, lastActiveDate: null, since: null });

    const res = await run();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ reset: 2 });

    const streakOf = async (uid: string) => ((await readDoc(`users/${uid}`)) as UserDoc).streak;
    expect(await streakOf("old")).toEqual({ current: 0, best: 9, lastActiveDate: "2026-12-10", since: "2026-12-06" });
    expect(await streakOf("guestOld")).toEqual({ current: 0, best: 4, lastActiveDate: "2026-12-01", since: "2026-11-28" });
    expect((await streakOf("yesterday")).current).toBe(3);
    expect((await streakOf("today")).current).toBe(2);
    expect(await streakOf("alreadyZero")).toEqual({
      current: 0,
      best: 7,
      lastActiveDate: "2026-11-01",
      since: "2026-10-26",
    });

    const board = await readDoc("leaderboard/old");
    expect(board).toMatchObject({ currentStreak: 0, bestStreak: 9, lastActiveDate: "2026-12-10", streakSince: "2026-12-06" });
    expect((await readDoc("leaderboard/yesterday"))?.currentStreak).toBe(3);
    expect((await readDoc("leaderboard/today"))?.currentStreak).toBe(2);
    expect(await readDoc("leaderboard/guestOld")).toBeUndefined();

    // A second run finds nothing left to reset.
    expect(await (await run()).json()).toEqual({ reset: 0 });
  });

  it("cron: handles more than one batch", async () => {
    const { db } = getAdmin();
    const streak: Streak = { current: 1, best: 2, lastActiveDate: "2026-12-01", since: "2026-12-01" };
    for (let start = 0; start < 450; start += 150) {
      const batch = db.batch();
      for (let i = start; i < start + 150; i++) {
        const uid = `u${String(i).padStart(3, "0")}`;
        batch.set(db.doc(`users/${uid}`), { ...newUserDoc(false, NOW), nickname: uid, streak });
        batch.set(db.doc(`leaderboard/${uid}`), {
          nickname: uid,
          currentStreak: 1,
          bestStreak: 2,
          totalReadings: 0,
          lastActiveDate: "2026-12-01",
          streakSince: "2026-12-01",
          updatedAt: Timestamp.fromDate(NOW),
        });
      }
      await batch.commit();
    }

    const res = await run();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ reset: 450 });

    const stillUsers = await db.collection("users").where("streak.current", ">", 0).count().get();
    expect(stillUsers.data().count).toBe(0);
    const stillBoard = await db.collection("leaderboard").where("currentStreak", ">", 0).count().get();
    expect(stillBoard.data().count).toBe(0);
    const best = await db.collection("users").where("streak.best", "==", 2).count().get();
    expect(best.data().count).toBe(450);
  }, 60_000);
});
