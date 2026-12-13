import { describe, expect, it } from "vitest";
import { AUTH_FALLBACK_MESSAGE, authErrorCode, authErrorMessage } from "./auth-errors";

describe("authErrorMessage", () => {
  it("maps common codes to Indonesian", () => {
    expect(authErrorMessage("auth/invalid-email")).toBe("Format email tidak valid.");
    expect(authErrorMessage("auth/popup-closed-by-user")).toBe("Jendela masuk ditutup sebelum selesai.");
    expect(authErrorMessage("auth/network-request-failed")).toBe("Tidak ada koneksi. Coba lagi.");
  });

  it("gives one message for unknown user and wrong password, so it never reveals which", () => {
    const messages = ["auth/user-not-found", "auth/wrong-password", "auth/invalid-credential"].map(authErrorMessage);
    expect(new Set(messages)).toEqual(new Set(["Email atau password salah."]));
  });

  it("falls back for unknown codes", () => {
    expect(authErrorMessage("auth/something-new")).toBe(AUTH_FALLBACK_MESSAGE);
    expect(authErrorMessage("")).toBe(AUTH_FALLBACK_MESSAGE);
  });
});

describe("authErrorCode", () => {
  it("reads the code of a Firebase error and nothing else", () => {
    expect(authErrorCode(Object.assign(new Error("x"), { code: "auth/popup-blocked" }))).toBe("auth/popup-blocked");
    expect(authErrorCode(new Error("x"))).toBe("");
    expect(authErrorCode("auth/popup-blocked")).toBe("");
    expect(authErrorCode(null)).toBe("");
  });
});
