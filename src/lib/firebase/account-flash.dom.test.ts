import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  isSignedInAccount,
  MERGED_MESSAGE,
  setAccountFlash,
  stepAfterAccount,
  takeAccountFlash,
  type AccountFlash,
} from "./account-flash";
import type { AccountDeps } from "./account";

const KEY = "jariyah:account-flash";
const merged: AccountFlash = { kind: "success", message: MERGED_MESSAGE };

beforeEach(() => {
  sessionStorage.clear();
  takeAccountFlash(); // drop any in-memory copy left by an earlier test
});

afterEach(() => vi.restoreAllMocks());

describe("takeAccountFlash", () => {
  it("returns a stored message once", () => {
    setAccountFlash(merged);
    expect(takeAccountFlash()).toEqual(merged);
    expect(takeAccountFlash()).toBeNull();
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });

  it("drops a malformed value (not JSON, or the wrong shape) and removes it", () => {
    sessionStorage.setItem(KEY, "{not json");
    expect(takeAccountFlash()).toBeNull();
    expect(sessionStorage.getItem(KEY)).toBeNull();

    sessionStorage.setItem(KEY, JSON.stringify({ kind: "celebrate", message: 1 }));
    expect(takeAccountFlash()).toBeNull();
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });

  it("falls back to memory when sessionStorage refuses, and still shows it once", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    setAccountFlash(merged);
    expect(takeAccountFlash()).toEqual(merged);
    expect(takeAccountFlash()).toBeNull();
  });
});

describe("stepAfterAccount", () => {
  it("maps each flow result to the next step", () => {
    expect(stepAfterAccount({ kind: "ok" }, true)).toEqual({ kind: "go", href: "/main" });
    expect(stepAfterAccount({ kind: "merged" }, true)).toEqual({ kind: "go", href: "/main", flash: merged });
    expect(stepAfterAccount({ kind: "needs-nickname" }, true)).toEqual({ kind: "go", href: "/lengkapi-profil" });
    expect(stepAfterAccount({ kind: "needs-nickname", message: "Dipakai." }, true)).toEqual({
      kind: "nickname",
      message: "Dipakai.",
    });
    expect(stepAfterAccount({ kind: "error", message: "Gagal." }, true)).toEqual({
      kind: "go",
      href: "/main",
      flash: { kind: "error", message: "Gagal." },
    });
    expect(stepAfterAccount({ kind: "error", message: "Gagal." }, false)).toEqual({ kind: "stay", message: "Gagal." });
  });
});

describe("isSignedInAccount", () => {
  const deps = (auth: unknown) => ({ auth }) as Pick<AccountDeps, "auth">;

  it("is true only for a signed-in, non-anonymous user", () => {
    expect(isSignedInAccount(deps({ currentUser: { isAnonymous: false } }))).toBe(true);
    expect(isSignedInAccount(deps({ currentUser: { isAnonymous: true } }))).toBe(false);
    expect(isSignedInAccount(deps({ currentUser: null }))).toBe(false);
  });

  it("is false when there is no Firebase (the getter throws)", () => {
    const throwing = {
      get auth(): never {
        throw new Error("browser only");
      },
    } as unknown as Pick<AccountDeps, "auth">;
    expect(isSignedInAccount(throwing)).toBe(false);
  });
});
