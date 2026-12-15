import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiResult } from "@/lib/api/client";
import {
  changePassword,
  deleteAccount,
  registerWithEmail,
  registerWithGoogle,
  sendReset,
  signInWithEmail,
  signInWithGoogle,
  type AccountDeps,
} from "./account";

type FakeUser = { uid: string; isAnonymous: boolean; email: string | null; getIdToken: () => Promise<string> };

const user = (uid: string, isAnonymous: boolean, email: string | null = null): FakeUser => ({
  uid,
  isAnonymous,
  email,
  getIdToken: async () => `token-${uid}`,
});

const authError = (code: string) => Object.assign(new Error(code), { code });

// Every call in order, so the tests can check the sequence of steps.
let calls: string[];

class FakeGoogleProvider {
  static credentialFromError = vi.fn();
}

function makeDeps(overrides: Partial<AccountDeps> = {}) {
  const guest = user("guest", true);
  const auth = { currentUser: guest as FakeUser | null };
  const fns = {
    EmailAuthProvider: {
      credential: vi.fn((email: string, password: string) => ({ kind: "email", email, password })),
    },
    GoogleAuthProvider: FakeGoogleProvider,
    linkWithCredential: vi.fn(async () => {
      calls.push("linkWithCredential");
      return { user: auth.currentUser };
    }),
    linkWithPopup: vi.fn(async () => {
      calls.push("linkWithPopup");
      return { user: auth.currentUser };
    }),
    signInWithEmailAndPassword: vi.fn(async (_auth: unknown, email: string) => {
      calls.push("signInWithEmailAndPassword");
      auth.currentUser = user("member", false, email);
      return { user: auth.currentUser };
    }),
    signInWithCredential: vi.fn(async () => {
      calls.push("signInWithCredential");
      auth.currentUser = user("member", false, "g@contoh.id");
      return { user: auth.currentUser };
    }),
    signInWithPopup: vi.fn(async () => {
      calls.push("signInWithPopup");
      auth.currentUser = user("member", false, "g@contoh.id");
      return { user: auth.currentUser };
    }),
    reauthenticateWithCredential: vi.fn(async () => {
      calls.push("reauthenticateWithCredential");
      return { user: auth.currentUser };
    }),
    reauthenticateWithPopup: vi.fn(async () => {
      calls.push("reauthenticateWithPopup");
      return { user: auth.currentUser };
    }),
    updatePassword: vi.fn(async () => {
      calls.push("updatePassword");
    }),
    sendPasswordResetEmail: vi.fn(async () => {
      calls.push("sendPasswordResetEmail");
    }),
  };
  const responses: Record<string, ApiResult<unknown>> = {
    "/api/account/register": { ok: true, data: { nickname: "Hamba" } },
    "/api/account/merge-ticket": { ok: true, data: { ticketId: "ticket-1" } },
    "/api/account/merge": { ok: true, data: { merged: true, streak: {}, totalReadings: 99 } },
    "/api/account/delete": { ok: true, data: { deleted: true } },
    "/api/profile/settings": { ok: true, data: {} },
  };
  const apiPost = vi.fn(async (path: string, _body: unknown, token: string) => {
    calls.push(`POST ${path} as ${token}`);
    return responses[path];
  });
  const deps = {
    auth,
    fns,
    apiPost,
    refresh: vi.fn(async () => {
      calls.push("refresh");
    }),
    signOutToGuest: vi.fn(async () => {
      calls.push("signOutToGuest");
    }),
    guestCompletedIds: [] as readonly number[] | null,
    ...overrides,
  };
  return { deps: deps as unknown as AccountDeps, fns, apiPost, responses, auth, raw: deps };
}

beforeEach(() => {
  calls = [];
  FakeGoogleProvider.credentialFromError.mockReset();
});

const input = { email: "a@contoh.id", password: "rahasia123", nickname: "Hamba" };

describe("registerWithEmail", () => {
  it("register email: link → refresh → register ok", async () => {
    const { deps, fns, apiPost } = makeDeps();
    await expect(registerWithEmail(input, deps)).resolves.toEqual({ kind: "ok" });
    expect(fns.EmailAuthProvider.credential).toHaveBeenCalledWith("a@contoh.id", "rahasia123");
    expect(calls).toEqual(["linkWithCredential", "refresh", "POST /api/account/register as token-guest"]);
    expect(apiPost).toHaveBeenCalledWith("/api/account/register", { nickname: "Hamba" }, "token-guest");
  });

  it("register email: NICKNAME_TAKEN gives needs-nickname", async () => {
    const { deps, responses } = makeDeps();
    responses["/api/account/register"] = {
      ok: false,
      error: { code: "NICKNAME_TAKEN", message: "Nickname ini sudah dipakai. Coba yang lain." },
    };
    await expect(registerWithEmail(input, deps)).resolves.toEqual({
      kind: "needs-nickname",
      message: "Nickname ini sudah dipakai. Coba yang lain.",
    });
  });

  it("register email: existing email with guest progress runs ticket → sign in → merge", async () => {
    const { deps, fns, apiPost } = makeDeps({ guestCompletedIds: [1, 2] });
    fns.linkWithCredential.mockRejectedValueOnce(authError("auth/email-already-in-use"));
    await expect(registerWithEmail(input, deps)).resolves.toEqual({ kind: "merged" });
    expect(calls).toEqual([
      "POST /api/account/merge-ticket as token-guest",
      "signInWithEmailAndPassword",
      "POST /api/account/merge as token-member",
    ]);
    expect(fns.signInWithEmailAndPassword).toHaveBeenCalledWith(deps.auth, "a@contoh.id", "rahasia123");
    expect(apiPost).toHaveBeenCalledWith("/api/account/merge", { ticketId: "ticket-1" }, "token-member");
  });

  it("register email: existing email without guest progress just signs in", async () => {
    const { deps, fns } = makeDeps({ guestCompletedIds: [] });
    fns.linkWithCredential.mockRejectedValueOnce(authError("auth/credential-already-in-use"));
    await expect(registerWithEmail(input, deps)).resolves.toEqual({ kind: "ok" });
    expect(calls).toEqual(["signInWithEmailAndPassword"]);
  });

  it("register email: wrong password for an existing email says so", async () => {
    const { deps, fns } = makeDeps({ guestCompletedIds: [] });
    fns.linkWithCredential.mockRejectedValueOnce(authError("auth/email-already-in-use"));
    fns.signInWithEmailAndPassword.mockRejectedValueOnce(authError("auth/invalid-credential"));
    await expect(registerWithEmail(input, deps)).resolves.toEqual({
      kind: "error",
      message: "Email ini sudah terdaftar. Masuk dengan password akun itu.",
    });
  });

  it("register email: a password under 8 characters never reaches Firebase", async () => {
    const { deps, fns } = makeDeps();
    const result = await registerWithEmail({ ...input, password: "1234567" }, deps);
    expect(result).toEqual({ kind: "error", message: "Password minimal 8 karakter." });
    expect(fns.linkWithCredential).not.toHaveBeenCalled();
  });

  it("register email: the guest's local theme goes to the account after linking", async () => {
    const { deps, apiPost } = makeDeps({ localTheme: "malam" });
    await expect(registerWithEmail(input, deps)).resolves.toEqual({ kind: "ok" });
    expect(apiPost).toHaveBeenLastCalledWith("/api/profile/settings", { theme: "malam" }, "token-guest");
  });
});

describe("registerWithGoogle", () => {
  it("links the guest, refreshes, and registers the nickname", async () => {
    const { deps } = makeDeps();
    await expect(registerWithGoogle({ nickname: "Hamba" }, deps)).resolves.toEqual({ kind: "ok" });
    expect(calls).toEqual(["linkWithPopup", "refresh", "POST /api/account/register as token-guest"]);
  });

  it("register google: credential-already-in-use merges via signInWithCredential", async () => {
    const { deps, fns } = makeDeps({ guestCompletedIds: [3] });
    const err = authError("auth/credential-already-in-use");
    const googleCred = { kind: "google" };
    fns.linkWithPopup.mockImplementationOnce(async () => {
      calls.push("linkWithPopup");
      throw err;
    });
    FakeGoogleProvider.credentialFromError.mockReturnValueOnce(googleCred);

    await expect(registerWithGoogle({ nickname: "Hamba" }, deps)).resolves.toEqual({ kind: "merged" });
    expect(FakeGoogleProvider.credentialFromError).toHaveBeenCalledWith(err);
    expect(fns.signInWithCredential).toHaveBeenCalledWith(deps.auth, googleCred);
    expect(calls).toEqual([
      "linkWithPopup",
      "POST /api/account/merge-ticket as token-guest",
      "signInWithCredential",
      "POST /api/account/merge as token-member",
    ]);
  });

  it("a closed popup is an error in Indonesian", async () => {
    const { deps, fns } = makeDeps();
    fns.linkWithPopup.mockRejectedValueOnce(authError("auth/popup-closed-by-user"));
    await expect(registerWithGoogle({ nickname: "Hamba" }, deps)).resolves.toEqual({
      kind: "error",
      message: "Jendela masuk ditutup sebelum selesai.",
    });
  });
});

describe("signInWithEmail / signInWithGoogle", () => {
  it("sign in without guest progress skips merge", async () => {
    const { deps, apiPost } = makeDeps({ guestCompletedIds: [] });
    await expect(signInWithEmail({ email: "a@contoh.id", password: "rahasia123" }, deps)).resolves.toEqual({
      kind: "ok",
    });
    expect(calls).toEqual(["signInWithEmailAndPassword"]);
    expect(apiPost).not.toHaveBeenCalled();
  });

  it("sign in with guest progress runs ticket → sign in → merge", async () => {
    const { deps } = makeDeps({ guestCompletedIds: [1] });
    await expect(signInWithEmail({ email: "a@contoh.id", password: "rahasia123" }, deps)).resolves.toEqual({
      kind: "merged",
    });
    expect(calls).toEqual([
      "POST /api/account/merge-ticket as token-guest",
      "signInWithEmailAndPassword",
      "POST /api/account/merge as token-member",
    ]);
  });

  it("merges to be safe while the guest's progress is not known yet", async () => {
    const { deps } = makeDeps({ guestCompletedIds: null });
    await expect(signInWithEmail({ email: "a@contoh.id", password: "rahasia123" }, deps)).resolves.toEqual({
      kind: "merged",
    });
  });

  it("a failed ticket stops before signing in, so the guest keeps its progress", async () => {
    const { deps, fns, responses } = makeDeps({ guestCompletedIds: [1] });
    responses["/api/account/merge-ticket"] = { ok: false, error: { code: "NETWORK", message: "Tidak ada koneksi. Coba lagi." } };
    await expect(signInWithEmail({ email: "a@contoh.id", password: "rahasia123" }, deps)).resolves.toEqual({
      kind: "error",
      message: "Tidak ada koneksi. Coba lagi.",
    });
    expect(fns.signInWithEmailAndPassword).not.toHaveBeenCalled();
  });

  it("merge failure after sign in still leaves the player signed in and reports the error", async () => {
    const { deps, responses, auth, raw, apiPost } = makeDeps({ guestCompletedIds: [1] });
    responses["/api/account/merge"] = {
      ok: false,
      error: { code: "MERGE_TICKET_INVALID", message: "Penggabungan progres tidak berlaku lagi. Coba masuk sekali lagi." },
    };
    await expect(signInWithEmail({ email: "a@contoh.id", password: "rahasia123" }, deps)).resolves.toEqual({
      kind: "error",
      message: "Kamu sudah masuk, tapi progres tamu belum berhasil digabung.",
    });
    expect(auth.currentUser?.uid).toBe("member");
    expect(raw.signOutToGuest).not.toHaveBeenCalled();
    // An invalid ticket is not retried.
    expect(apiPost.mock.calls.filter(([path]) => path === "/api/account/merge")).toHaveLength(1);
  });

  it("a merge lost to the network is retried once with the same ticket", async () => {
    const { deps, apiPost } = makeDeps({ guestCompletedIds: [1] });
    apiPost.mockImplementation(async (path: string, _body: unknown, token: string) => {
      calls.push(`POST ${path} as ${token}`);
      if (path === "/api/account/merge-ticket") return { ok: true, data: { ticketId: "ticket-1" } };
      const attempts = calls.filter((c) => c.startsWith("POST /api/account/merge as")).length;
      return attempts === 1
        ? { ok: false, error: { code: "NETWORK", message: "Tidak ada koneksi. Coba lagi." } }
        : { ok: true, data: { merged: true } };
    });
    await expect(signInWithEmail({ email: "a@contoh.id", password: "rahasia123" }, deps)).resolves.toEqual({
      kind: "merged",
    });
    expect(apiPost.mock.calls.filter(([path]) => path === "/api/account/merge")).toEqual([
      ["/api/account/merge", { ticketId: "ticket-1" }, "token-member"],
      ["/api/account/merge", { ticketId: "ticket-1" }, "token-member"],
    ]);
  });

  it("a retry that finds the ticket already used counts as merged: the first attempt went through but its answer was lost", async () => {
    const { deps, apiPost, raw } = makeDeps({ guestCompletedIds: [1] });
    apiPost.mockImplementation(async (path: string, _body: unknown, token: string) => {
      calls.push(`POST ${path} as ${token}`);
      if (path === "/api/account/merge-ticket") return { ok: true, data: { ticketId: "ticket-1" } };
      const attempts = calls.filter((c) => c.startsWith("POST /api/account/merge as")).length;
      return attempts === 1
        ? { ok: false, error: { code: "INTERNAL", message: "Terjadi gangguan. Coba lagi." } }
        : {
            ok: false,
            error: { code: "MERGE_TICKET_INVALID", message: "Penggabungan progres tidak berlaku lagi. Coba masuk sekali lagi." },
          };
    });
    await expect(signInWithEmail({ email: "a@contoh.id", password: "rahasia123" }, deps)).resolves.toEqual({
      kind: "merged",
    });
    expect(apiPost.mock.calls.filter(([path]) => path === "/api/account/merge")).toHaveLength(2);
    expect(raw.signOutToGuest).not.toHaveBeenCalled();
  });

  it("a merge that fails twice reports it without promising a retry merges", async () => {
    const { deps, responses, apiPost, raw } = makeDeps({ guestCompletedIds: [1] });
    responses["/api/account/merge"] = { ok: false, error: { code: "INTERNAL", message: "Terjadi gangguan. Coba lagi." } };
    await expect(signInWithEmail({ email: "a@contoh.id", password: "rahasia123" }, deps)).resolves.toEqual({
      kind: "error",
      message: "Kamu sudah masuk, tapi progres tamu belum berhasil digabung.",
    });
    expect(apiPost.mock.calls.filter(([path]) => path === "/api/account/merge")).toHaveLength(2);
    expect(raw.signOutToGuest).not.toHaveBeenCalled();
  });

  it("wrong email or password does not say which one", async () => {
    for (const code of ["auth/user-not-found", "auth/wrong-password", "auth/invalid-credential"]) {
      const { deps, fns } = makeDeps();
      fns.signInWithEmailAndPassword.mockRejectedValueOnce(authError(code));
      await expect(signInWithEmail({ email: "a@contoh.id", password: "x" }, deps)).resolves.toEqual({
        kind: "error",
        message: "Email atau password salah.",
      });
    }
  });

  it("google sign-in into an existing account merges guest progress", async () => {
    const { deps, fns } = makeDeps({ guestCompletedIds: [2] });
    fns.linkWithPopup.mockImplementationOnce(async () => {
      calls.push("linkWithPopup");
      throw authError("auth/credential-already-in-use");
    });
    FakeGoogleProvider.credentialFromError.mockReturnValueOnce({ kind: "google" });
    await expect(signInWithGoogle(deps)).resolves.toEqual({ kind: "merged" });
    expect(calls).toEqual([
      "linkWithPopup",
      "POST /api/account/merge-ticket as token-guest",
      "signInWithCredential",
      "POST /api/account/merge as token-member",
    ]);
  });

  it("google sign-in with a new Google account keeps the guest and asks for a nickname", async () => {
    const { deps } = makeDeps();
    await expect(signInWithGoogle(deps)).resolves.toEqual({ kind: "needs-nickname" });
    expect(calls).toEqual(["linkWithPopup", "refresh"]);
  });

  it("google sign-in without a current user uses signInWithPopup", async () => {
    const { deps, auth } = makeDeps();
    auth.currentUser = null;
    await expect(signInWithGoogle(deps)).resolves.toEqual({ kind: "ok" });
    expect(calls).toEqual(["signInWithPopup"]);
  });
});

describe("sendReset", () => {
  it("sendReset never reveals whether the email exists", async () => {
    const sent = makeDeps();
    const missing = makeDeps();
    missing.fns.sendPasswordResetEmail.mockRejectedValueOnce(authError("auth/user-not-found"));

    const a = await sendReset("ada@contoh.id", sent.deps);
    const b = await sendReset("tidak-ada@contoh.id", missing.deps);
    expect(a).toEqual({ kind: "ok", message: "Kalau email itu terdaftar, tautan reset sudah dikirim." });
    expect(b).toEqual(a);
  });
});

describe("changePassword", () => {
  it("reauthenticates with the old password, updates, then signs in again with the new one", async () => {
    const { deps, fns, auth } = makeDeps();
    auth.currentUser = user("member", false, "m@contoh.id");
    await expect(changePassword("lama12345", "baru12345", deps)).resolves.toEqual({ kind: "ok" });
    expect(fns.EmailAuthProvider.credential).toHaveBeenNthCalledWith(1, "m@contoh.id", "lama12345");
    expect(fns.updatePassword).toHaveBeenCalledWith(auth.currentUser, "baru12345");
    // The update revokes tokens from sign-ins before it (the emulator's firebase-admin always checks this): a fresh
    // sign-in with the new password keeps the API calls that follow working.
    expect(fns.EmailAuthProvider.credential).toHaveBeenNthCalledWith(2, "m@contoh.id", "baru12345");
    expect(calls).toEqual(["reauthenticateWithCredential", "updatePassword", "reauthenticateWithCredential"]);
  });

  it("a failed sign-in after the update still reports the change as done", async () => {
    const { deps, fns, auth } = makeDeps();
    auth.currentUser = user("member", false, "m@contoh.id");
    fns.reauthenticateWithCredential
      .mockImplementationOnce(async () => {
        calls.push("reauthenticateWithCredential");
        return { user: auth.currentUser };
      })
      .mockRejectedValueOnce(authError("auth/network-request-failed"));
    await expect(changePassword("lama12345", "baru12345", deps)).resolves.toEqual({ kind: "ok" });
    expect(fns.updatePassword).toHaveBeenCalledTimes(1);
  });

  it("rejects a new password under 8 characters without calling Firebase", async () => {
    const { deps, auth } = makeDeps();
    auth.currentUser = user("member", false, "m@contoh.id");
    await expect(changePassword("lama12345", "pendek", deps)).resolves.toEqual({
      kind: "error",
      message: "Password baru minimal 8 karakter.",
    });
    expect(calls).toEqual([]);
  });

  it("a wrong old password says so", async () => {
    const { deps, fns, auth } = makeDeps();
    auth.currentUser = user("member", false, "m@contoh.id");
    fns.reauthenticateWithCredential.mockRejectedValueOnce(authError("auth/invalid-credential"));
    await expect(changePassword("salah", "baru12345", deps)).resolves.toEqual({
      kind: "error",
      message: "Password lama salah.",
    });
    expect(fns.updatePassword).not.toHaveBeenCalled();
  });
});

describe("deleteAccount", () => {
  it("deleteAccount: reauth → delete → sign out", async () => {
    const { deps, fns, auth, apiPost } = makeDeps();
    auth.currentUser = user("member", false, "m@contoh.id");
    await expect(deleteAccount({ password: "rahasia123" }, deps)).resolves.toEqual({ kind: "ok" });
    expect(fns.EmailAuthProvider.credential).toHaveBeenCalledWith("m@contoh.id", "rahasia123");
    expect(apiPost).toHaveBeenCalledWith("/api/account/delete", { confirm: "HAPUS" }, "token-member");
    expect(calls).toEqual([
      "reauthenticateWithCredential",
      "POST /api/account/delete as token-member",
      "signOutToGuest",
    ]);
  });

  it("reauthenticates a Google account with a popup", async () => {
    const { deps, auth } = makeDeps();
    auth.currentUser = user("member", false, "g@contoh.id");
    await expect(deleteAccount({}, deps)).resolves.toEqual({ kind: "ok" });
    expect(calls).toEqual(["reauthenticateWithPopup", "POST /api/account/delete as token-member", "signOutToGuest"]);
  });

  it("deletes nothing and stays signed in when reauth fails or the server refuses", async () => {
    const failedReauth = makeDeps();
    failedReauth.auth.currentUser = user("member", false, "m@contoh.id");
    failedReauth.fns.reauthenticateWithCredential.mockRejectedValueOnce(authError("auth/wrong-password"));
    await expect(deleteAccount({ password: "salah" }, failedReauth.deps)).resolves.toEqual({
      kind: "error",
      message: "Password salah.",
    });
    expect(failedReauth.apiPost).not.toHaveBeenCalled();
    expect(failedReauth.raw.signOutToGuest).not.toHaveBeenCalled();

    calls = [];
    const refused = makeDeps();
    refused.auth.currentUser = user("member", false, "m@contoh.id");
    const message = "Masuk ulang dulu sebelum menghapus akun.";
    refused.responses["/api/account/delete"] = { ok: false, error: { code: "REAUTH_REQUIRED", message } };
    await expect(deleteAccount({ password: "rahasia123" }, refused.deps)).resolves.toEqual({ kind: "error", message });
    expect(refused.raw.signOutToGuest).not.toHaveBeenCalled();
  });
});
