import { readFileSync } from "node:fs";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from "firebase/firestore";

import { FIRESTORE_HOST } from "./emu-helpers";

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-jariyah",
    firestore: {
      rules: readFileSync("firestore.rules", "utf8"),
      host: FIRESTORE_HOST.split(":")[0],
      port: Number(FIRESTORE_HOST.split(":")[1]),
    },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "users/alice"), { totalReadings: 5 });
    await setDoc(doc(db, "users/bob"), { totalReadings: 9 });
    await setDoc(doc(db, "leaderboard/alice"), { currentStreak: 2 });
    await setDoc(doc(db, "nicknames/alice"), { uid: "alice" });
    await setDoc(doc(db, "mergeTickets/t1"), { guestUid: "alice" });
  });
});

describe("firestore rules", () => {
  it("owner can read own user doc", async () => {
    const db = env.authenticatedContext("alice").firestore();
    await assertSucceeds(getDoc(doc(db, "users/alice")));
  });

  it("cannot read another user doc", async () => {
    const db = env.authenticatedContext("alice").firestore();
    await assertFails(getDoc(doc(db, "users/bob")));
  });

  it("owner cannot write own user doc", async () => {
    const db = env.authenticatedContext("alice").firestore();
    await assertFails(setDoc(doc(db, "users/alice"), { totalReadings: 999 }));
    await assertFails(updateDoc(doc(db, "users/alice"), { totalReadings: 999 }));
    await assertFails(deleteDoc(doc(db, "users/alice")));
  });

  it("anyone can read leaderboard", async () => {
    await assertSucceeds(
      getDoc(doc(env.unauthenticatedContext().firestore(), "leaderboard/alice")),
    );
    await assertSucceeds(
      getDoc(doc(env.authenticatedContext("bob").firestore(), "leaderboard/alice")),
    );
  });

  it("nobody can write leaderboard", async () => {
    const db = env.authenticatedContext("alice").firestore();
    await assertFails(setDoc(doc(db, "leaderboard/alice"), { currentStreak: 99 }));
    await assertFails(deleteDoc(doc(db, "leaderboard/alice")));
    await assertFails(
      setDoc(doc(env.unauthenticatedContext().firestore(), "leaderboard/x"), { currentStreak: 1 }),
    );
  });

  it("nicknames and mergeTickets are unreadable", async () => {
    const db = env.authenticatedContext("alice").firestore();
    await assertFails(getDoc(doc(db, "nicknames/alice")));
    await assertFails(getDoc(doc(db, "mergeTickets/t1")));
  });

  it("nicknames and mergeTickets are unreadable and unwritable even for their owner or a guest", async () => {
    // alice owns nicknames/alice and is the guest of mergeTickets/t1.
    const owner = env.authenticatedContext("alice").firestore();
    await assertFails(setDoc(doc(owner, "nicknames/alice"), { uid: "alice" }));
    await assertFails(deleteDoc(doc(owner, "nicknames/alice")));
    await assertFails(setDoc(doc(owner, "nicknames/zahra"), { uid: "alice" }));
    await assertFails(updateDoc(doc(owner, "mergeTickets/t1"), { used: true }));
    await assertFails(setDoc(doc(owner, "mergeTickets/t2"), { guestUid: "alice", used: false }));

    const guest = env.authenticatedContext("guest1", { firebase: { sign_in_provider: "anonymous" } }).firestore();
    await assertFails(getDoc(doc(guest, "nicknames/alice")));
    await assertFails(getDoc(doc(guest, "mergeTickets/t1")));
    await assertFails(setDoc(doc(guest, "mergeTickets/t3"), { guestUid: "guest1", used: false }));

    const anon = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anon, "nicknames/alice")));
    await assertFails(getDoc(doc(anon, "mergeTickets/t1")));
  });

  it("unauthenticated cannot read users", async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, "users/alice")));
  });
});
