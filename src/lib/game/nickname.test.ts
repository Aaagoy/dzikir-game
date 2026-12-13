import { describe, expect, it } from "vitest";
import { normalizeNickname, validateNickname } from "./nickname";

describe("normalizeNickname", () => {
  it("collapses spaces and trims", () => {
    expect(normalizeNickname("  Abu   Bakar  ")).toBe("Abu Bakar");
  });
});

describe("validateNickname", () => {
  it("rejects 2 and 21 characters", () => {
    expect(validateNickname("ab")).toEqual({ ok: false, reason: "FORMAT" });
    expect(validateNickname("a".repeat(20)).ok).toBe(true);
    expect(validateNickname("a".repeat(21))).toEqual({ ok: false, reason: "FORMAT" });
  });
  it("rejects symbols and emoji", () => {
    expect(validateNickname("abc!")).toEqual({ ok: false, reason: "FORMAT" });
    expect(validateNickname("abc😀")).toEqual({ ok: false, reason: "FORMAT" });
    expect(validateNickname("abc-def")).toEqual({ ok: false, reason: "FORMAT" });
  });
  it("accepts 'Abu_Bakar 99'", () => {
    expect(validateNickname("Abu_Bakar 99")).toEqual({ ok: true, nickname: "Abu_Bakar 99", lower: "abu_bakar 99" });
  });
  it("normalizes before validating", () => {
    expect(validateNickname("  Siti   Aisyah ")).toEqual({ ok: true, nickname: "Siti Aisyah", lower: "siti aisyah" });
  });
  it("blocks a listed word hidden with spaces or underscores", () => {
    expect(validateNickname("k o n t_o l")).toEqual({ ok: false, reason: "BLOCKED" });
    expect(validateNickname("Fuck_you")).toEqual({ ok: false, reason: "BLOCKED" });
  });
  it("lets ordinary names through", () => {
    for (const n of ["Muhammad Ali", "Fatimah", "Hamba Allah", "Dzikir Pagi 7", "Ahmad_Dahlan"]) {
      expect(validateNickname(n).ok, n).toBe(true);
    }
  });

  it("does not block names that merely contain a short listed word", () => {
    for (const n of ["Mashitah", "Mashitoh", "Kashita", "Mas Hitam", "Analisa", "Assalam", "Pasukan", "Abu_Bakar 99", "Ali"]) {
      expect(validateNickname(n).ok, n).toBe(true);
    }
  });
  it("blocks leetspeak, token-only words, and long words", () => {
    for (const n of ["k0nt0l", "Pukimak", "asu", "si_asu", "Bang Sat", "Ngewe 99", "sh1t"]) {
      expect(validateNickname(n), n).toEqual({ ok: false, reason: "BLOCKED" });
    }
  });
});
