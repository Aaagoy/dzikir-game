import { Timestamp } from "firebase-admin/firestore";

import { newUserDoc, type UserDoc } from "@/lib/api/user-doc";
import { getAdmin } from "@/lib/firebase/admin";
import { type Streak } from "@/lib/game/streak";

import { clearFirestore, signUpEmail, signUpGuest } from "../../../../tests/emu-helpers";
import { registerAccount } from "../account/register/route";
import { myRank } from "../leaderboard/me/route";
import { changeAvatar } from "./avatar/route";
import { changeNickname } from "./nickname/route";
import { updateSettings } from "./settings/route";

/** 2026-12-12 (Sabtu) 10.00 WIB. */
const T0 = new Date("2026-12-12T03:00:00Z");
const WEEK = 7 * 24 * 60 * 60 * 1000;
const at = (ms: number) => new Date(T0.getTime() + ms);

function post(path: string, token: string | null, body?: unknown): Request {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token !== null) headers.authorization = `Bearer ${token}`;
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function get(path: string, token: string | null): Request {
  const headers: Record<string, string> = {};
  if (token !== null) headers.authorization = `Bearer ${token}`;
  return new Request(`http://localhost${path}`, { headers });
}

const register = (token: string, nickname: string, now = T0) =>
  registerAccount(post("/api/account/register", token, { nickname }), now);
const rename = (token: string | null, nickname: unknown, now = T0) =>
  changeNickname(post("/api/profile/nickname", token, { nickname }), now);
const setAvatar = (token: string | null, avatar: unknown, now = T0) =>
  changeAvatar(post("/api/profile/avatar", token, { avatar }), now);
const settings = (token: string | null, body: unknown, now = T0) =>
  updateSettings(post("/api/profile/settings", token, body), now);
const rankOf = (token: string | null, now = T0) => myRank(get("/api/leaderboard/me", token), now);

async function errorOf(res: Response): Promise<{ code: string; message: string; availableAt?: string }> {
  const json = (await res.json()) as { error: { code: string; message: string; availableAt?: string } };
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

const email = () => `${crypto.randomUUID()}@contoh.test`;

/** A registered player with nickname `nickname` (registered at T0) and its ID token. */
async function registered(nickname: string, extra: Partial<UserDoc> = {}): Promise<{ uid: string; idToken: string }> {
  const account = await signUpEmail(email());
  if (Object.keys(extra).length > 0) await seedUser(account.uid, false, extra);
  const res = await register(account.idToken, nickname);
  expect(res.status).toBe(200);
  return account;
}

/** A data URL whose bytes start like a real WebP file (RIFF....WEBP) and are exactly `size` bytes long. */
function webp(size: number): string {
  const bytes = Buffer.alloc(size, 7);
  bytes.write("RIFF", 0, "ascii");
  bytes.writeUInt32LE(size - 8, 4);
  bytes.write("WEBP", 8, "ascii");
  return `data:image/webp;base64,${bytes.toString("base64")}`;
}

/** A data URL whose bytes start like a real JPEG file (SOI marker FF D8 FF) and are exactly `size` bytes long. */
function jpeg(size: number): string {
  const bytes = Buffer.alloc(size, 7);
  bytes.set([0xff, 0xd8, 0xff, 0xe0], 0);
  return `data:image/jpeg;base64,${bytes.toString("base64")}`;
}

const AVATAR_INVALID = { code: "AVATAR_INVALID", message: "Foto harus berformat WebP atau JPEG dan paling besar 80 KB." };

beforeEach(async () => {
  await clearFirestore();
});

describe("POST /api/profile/nickname", () => {
  it("nickname: cooldown boundary 7d-1ms vs 7d with availableAt", async () => {
    const { uid, idToken } = await registered("Zahra");

    // The first nickname (from register) does not count, so the first change is allowed at once.
    const first = await rename(idToken, "Zahra Putri", T0);
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ nickname: "Zahra Putri", nextChangeAt: at(WEEK).toISOString() });

    const early = await rename(idToken, "Zahra Ayu", at(WEEK - 1));
    expect(early.status).toBe(429);
    expect(await errorOf(early)).toEqual({
      code: "COOLDOWN",
      message: "Bisa diganti lagi pada Sabtu, 19 Des 2026.",
      availableAt: at(WEEK).toISOString(),
    });
    expect((await readUser(uid))?.nickname).toBe("Zahra Putri");
    expect(await readDoc("nicknames/zahra ayu")).toBeUndefined();

    const onTime = await rename(idToken, "Zahra Ayu", at(WEEK));
    expect(onTime.status).toBe(200);
    expect(await onTime.json()).toEqual({ nickname: "Zahra Ayu", nextChangeAt: at(2 * WEEK).toISOString() });
    const user = await readUser(uid);
    expect(user?.nickname).toBe("Zahra Ayu");
    expect(user?.nicknameLower).toBe("zahra ayu");
    expect(user?.nicknameChangedAt?.toMillis()).toBe(at(WEEK).getTime());
  });

  it("nickname: guest is NOT_REGISTERED, no nickname yet is INVALID_REQUEST, bad input is NICKNAME_INVALID", async () => {
    const guest = await signUpGuest();
    const asGuest = await rename(guest.idToken, "Zahra");
    expect(asGuest.status).toBe(403);
    expect((await errorOf(asGuest)).code).toBe("NOT_REGISTERED");

    const fresh = await signUpEmail(email());
    const noProfile = await rename(fresh.idToken, "Zahra");
    expect(noProfile.status).toBe(400);
    expect(await errorOf(noProfile)).toEqual({ code: "INVALID_REQUEST", message: "Lengkapi profil dulu." });
    expect(await readDoc("nicknames/zahra")).toBeUndefined();

    const { idToken } = await registered("Budi");
    const format = await rename(idToken, "ab");
    expect(format.status).toBe(400);
    expect(await errorOf(format)).toEqual({
      code: "NICKNAME_INVALID",
      message: "Nickname 3–20 karakter: huruf, angka, spasi, atau _.",
    });
    const blocked = await rename(idToken, "fuck");
    expect(await errorOf(blocked)).toEqual({ code: "NICKNAME_INVALID", message: "Nickname ini tidak bisa dipakai." });
    const notString = await rename(idToken, 42);
    expect((await errorOf(notString)).code).toBe("INVALID_REQUEST");

    const noToken = await rename(null, "Zahra");
    expect(noToken.status).toBe(401);
  });

  it("nickname: swap frees the old key and updates leaderboard", async () => {
    const { uid, idToken } = await registered("Zahra");

    const res = await rename(idToken, "Budi", at(60_000));
    expect(res.status).toBe(200);

    expect(await readDoc("nicknames/zahra")).toBeUndefined();
    expect((await readDoc("nicknames/budi"))?.uid).toBe(uid);
    const board = await readDoc(`leaderboard/${uid}`);
    expect(board?.nickname).toBe("Budi");
    expect((board?.updatedAt as Timestamp).toMillis()).toBe(at(60_000).getTime());

    // The old nickname is free for someone else.
    const other = await signUpEmail(email());
    expect((await register(other.idToken, "zahra")).status).toBe(200);
    expect((await readDoc("nicknames/zahra"))?.uid).toBe(other.uid);
  });

  it("nickname: changing only the letter case counts as a change and keeps the key", async () => {
    const { uid, idToken } = await registered("Ahmad");

    const res = await rename(idToken, "AHMAD");
    expect(res.status).toBe(200);
    expect((await readDoc("nicknames/ahmad"))?.uid).toBe(uid);
    expect((await readUser(uid))?.nickname).toBe("AHMAD");
    expect((await readDoc(`leaderboard/${uid}`))?.nickname).toBe("AHMAD");

    const again = await rename(idToken, "Ahmad", at(1000));
    expect(again.status).toBe(429);
    expect((await errorOf(again)).code).toBe("COOLDOWN");
  });

  it("nickname: resending the current nickname changes nothing", async () => {
    const { uid, idToken } = await registered("Zahra");
    expect((await rename(idToken, "Zahra Putri")).status).toBe(200);

    // A resend after a lost response: same answer, no new cooldown.
    const resend = await rename(idToken, "Zahra Putri", at(1000));
    expect(resend.status).toBe(200);
    expect(await resend.json()).toEqual({ nickname: "Zahra Putri", nextChangeAt: at(WEEK).toISOString() });
    expect((await readUser(uid))?.nicknameChangedAt?.toMillis()).toBe(T0.getTime());
  });

  it("nickname: taken by someone else is NICKNAME_TAKEN", async () => {
    await registered("Zahra");
    const b = await registered("Budi");

    const res = await rename(b.idToken, "ZAHRA");

    expect(res.status).toBe(409);
    expect(await errorOf(res)).toEqual({ code: "NICKNAME_TAKEN", message: "Nickname ini sudah dipakai. Coba yang lain." });
    const user = await readUser(b.uid);
    expect(user?.nickname).toBe("Budi");
    expect(user?.nicknameChangedAt).toBeNull();
    expect((await readDoc("nicknames/budi"))?.uid).toBe(b.uid);
    expect((await readDoc(`leaderboard/${b.uid}`))?.nickname).toBe("Budi");
  });
});

describe("POST /api/profile/avatar", () => {
  it("avatar: non-webp or > 80 KB is AVATAR_INVALID", async () => {
    const { uid, idToken } = await registered("Zahra");
    const expected = AVATAR_INVALID;
    const png = `data:image/png;base64,${Buffer.from("not a webp").toString("base64")}`;
    const fakeWebp = `data:image/webp;base64,${Buffer.alloc(64, 1).toString("base64")}`;

    for (const avatar of [png, fakeWebp, webp(80 * 1024 + 1), "data:image/webp;base64,@@@@", "data:image/webp;base64,"]) {
      const res = await setAvatar(idToken, avatar);
      expect(res.status).toBe(400);
      expect(await errorOf(res)).toEqual(expected);
    }
    expect((await readUser(uid))?.avatar).toBeNull();

    const notString = await setAvatar(idToken, 42);
    expect(notString.status).toBe(400);
    expect((await errorOf(notString)).code).toBe("INVALID_REQUEST");

    const guest = await signUpGuest();
    const asGuest = await setAvatar(guest.idToken, webp(100));
    expect(asGuest.status).toBe(403);
    expect((await errorOf(asGuest)).code).toBe("NOT_REGISTERED");

    const max = webp(80 * 1024);
    const ok = await setAvatar(idToken, max);
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ nextChangeAt: at(WEEK).toISOString() });
    const user = await readUser(uid);
    expect(user?.avatar).toBe(max);
    expect(user?.avatarChangedAt?.toMillis()).toBe(T0.getTime());
  });

  it("avatar: JPEG accepted (Safari cannot make WebP), a fake or oversized JPEG is AVATAR_INVALID", async () => {
    const { uid, idToken } = await registered("Zahra");
    const fakeJpeg = `data:image/jpeg;base64,${Buffer.alloc(64, 1).toString("base64")}`;
    // A real WebP file labelled as JPEG, and a JPEG labelled as WebP: the signature must match the label.
    const webpAsJpeg = webp(200).replace("data:image/webp;", "data:image/jpeg;");
    const jpegAsWebp = jpeg(200).replace("data:image/jpeg;", "data:image/webp;");

    for (const avatar of [fakeJpeg, webpAsJpeg, jpegAsWebp, jpeg(80 * 1024 + 1), "data:image/jpeg;base64,"]) {
      const res = await setAvatar(idToken, avatar);
      expect(res.status).toBe(400);
      expect(await errorOf(res)).toEqual(AVATAR_INVALID);
    }
    expect((await readUser(uid))?.avatar).toBeNull();

    const max = jpeg(80 * 1024);
    const ok = await setAvatar(idToken, max);
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ nextChangeAt: at(WEEK).toISOString() });
    expect((await readUser(uid))?.avatar).toBe(max);
  });

  it("avatar: null removal counts for cooldown", async () => {
    const { uid, idToken } = await registered("Zahra");
    expect((await setAvatar(idToken, webp(500), T0)).status).toBe(200);

    const early = await setAvatar(idToken, null, at(WEEK - 1));
    expect(early.status).toBe(429);
    expect(await errorOf(early)).toEqual({
      code: "COOLDOWN",
      message: "Bisa diganti lagi pada Sabtu, 19 Des 2026.",
      availableAt: at(WEEK).toISOString(),
    });
    expect((await readUser(uid))?.avatar).toBe(webp(500));

    const removed = await setAvatar(idToken, null, at(WEEK));
    expect(removed.status).toBe(200);
    expect(await removed.json()).toEqual({ nextChangeAt: at(2 * WEEK).toISOString() });
    const user = await readUser(uid);
    expect(user?.avatar).toBeNull();
    expect(user?.avatarChangedAt?.toMillis()).toBe(at(WEEK).getTime());

    const tooSoon = await setAvatar(idToken, webp(600), at(WEEK + 60 * 60 * 1000));
    expect(tooSoon.status).toBe(429);
    expect((await errorOf(tooSoon)).availableAt).toBe(at(2 * WEEK).toISOString());
  });

  it("avatar: never written to leaderboard", async () => {
    const { uid, idToken } = await registered("Zahra");

    expect((await setAvatar(idToken, webp(700))).status).toBe(200);
    expect((await rename(idToken, "Zahra Putri", at(1000))).status).toBe(200);
    expect((await settings(idToken, { hideFromLeaderboard: true }, at(2000))).status).toBe(200);
    expect((await settings(idToken, { hideFromLeaderboard: false }, at(3000))).status).toBe(200);

    const board = await readDoc(`leaderboard/${uid}`);
    expect(board).toBeDefined();
    expect(Object.keys(board ?? {}).sort()).toEqual(
      ["bestStreak", "currentStreak", "lastActiveDate", "nickname", "streakSince", "totalReadings", "updatedAt"].sort(),
    );
    expect(JSON.stringify(board)).not.toContain("data:image");
  });
});

describe("POST /api/profile/settings", () => {
  it("settings: guest may set theme; guest hide is NOT_REGISTERED", async () => {
    const guest = await signUpGuest();

    const res = await settings(guest.idToken, { theme: "malam" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ theme: "malam", hideFromLeaderboard: false });
    const user = await readUser(guest.uid);
    expect(user?.isAnonymous).toBe(true);
    expect(user?.theme).toBe("malam");

    const hide = await settings(guest.idToken, { theme: "arcade", hideFromLeaderboard: true });
    expect(hide.status).toBe(403);
    expect(await errorOf(hide)).toEqual({ code: "NOT_REGISTERED", message: "Fitur ini hanya untuk pemain terdaftar." });
    expect((await readUser(guest.uid))?.theme).toBe("malam");

    for (const body of [{}, { theme: "gelap" }, { hideFromLeaderboard: "ya" }, { theme: null }]) {
      const bad = await settings(guest.idToken, body);
      expect(bad.status).toBe(400);
      expect((await errorOf(bad)).code).toBe("INVALID_REQUEST");
    }
    expect((await settings(null, { theme: "fajar" })).status).toBe(401);
  });

  it("settings: hide removes and unhide recreates leaderboard doc", async () => {
    const streak: Streak = { current: 4, best: 6, lastActiveDate: "2026-12-12", since: "2026-12-09" };
    const { uid, idToken } = await registered("Zahra", { streak, totalReadings: 77 });
    expect(await readDoc(`leaderboard/${uid}`)).toBeDefined();

    const hide = await settings(idToken, { hideFromLeaderboard: true }, at(1000));
    expect(hide.status).toBe(200);
    expect(await hide.json()).toEqual({ theme: "auto", hideFromLeaderboard: true });
    expect(await readDoc(`leaderboard/${uid}`)).toBeUndefined();
    expect((await readUser(uid))?.hideFromLeaderboard).toBe(true);

    const unhide = await settings(idToken, { hideFromLeaderboard: false, theme: "fajar" }, at(2000));
    expect(unhide.status).toBe(200);
    expect(await unhide.json()).toEqual({ theme: "fajar", hideFromLeaderboard: false });
    expect(await readDoc(`leaderboard/${uid}`)).toEqual({
      nickname: "Zahra",
      currentStreak: 4,
      bestStreak: 6,
      totalReadings: 77,
      lastActiveDate: "2026-12-12",
      streakSince: "2026-12-09",
      updatedAt: Timestamp.fromDate(at(2000)),
    });
    const user = await readUser(uid);
    expect(user?.hideFromLeaderboard).toBe(false);
    expect(user?.theme).toBe("fajar");
  });
});

describe("GET /api/leaderboard/me", () => {
  async function seedRow(uid: string, currentStreak: number, totalReadings: number, lastActiveDate: string) {
    await getAdmin().db.doc(`leaderboard/${uid}`).set({
      nickname: uid,
      currentStreak,
      bestStreak: currentStreak,
      totalReadings,
      lastActiveDate,
      streakSince: lastActiveDate,
      updatedAt: Timestamp.fromDate(T0),
    });
  }

  it("me: rank with ties, hidden gets null", async () => {
    const streak: Streak = { current: 3, best: 3, lastActiveDate: "2026-12-12", since: "2026-12-10" };
    const me = await registered("Zahra", { streak, totalReadings: 50 });
    await seedRow("a", 5, 100, "2026-12-12");
    await seedRow("b", 3, 50, "2026-12-11"); // tie with me
    await seedRow("c", 3, 80, "2026-12-12");
    await seedRow("d", 1, 999, "2026-12-12");

    const res = await rankOf(me.idToken);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ rank: 3, shownStreak: 3, totalReadings: 50 });

    expect((await settings(me.idToken, { hideFromLeaderboard: true })).status).toBe(200);
    const hidden = await rankOf(me.idToken);
    expect(hidden.status).toBe(200);
    expect(await hidden.json()).toEqual({ rank: null });

    const noNickname = await signUpEmail(email());
    expect(await (await rankOf(noNickname.idToken)).json()).toEqual({ rank: null });

    const guest = await signUpGuest();
    const asGuest = await rankOf(guest.idToken);
    expect(asGuest.status).toBe(403);
    expect((await errorOf(asGuest)).code).toBe("NOT_REGISTERED");
    expect((await rankOf(null)).status).toBe(401);
  });

  it("me: broken streak shows 0", async () => {
    // Last active 2 days before T0 and the cron has not run yet: the stored streak is stale.
    const streak: Streak = { current: 9, best: 9, lastActiveDate: "2026-12-10", since: "2026-12-02" };
    const me = await registered("Zahra", { streak, totalReadings: 40 });
    await seedRow("x", 2, 10, "2026-12-12");
    await seedRow("y", 0, 50, "2026-12-01");
    await seedRow("z", 0, 30, "2026-12-01");

    const res = await rankOf(me.idToken);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ rank: 3, shownStreak: 0, totalReadings: 40 });
  });
});
