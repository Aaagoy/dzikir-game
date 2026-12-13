import { describe, expect, it } from "vitest";
import { canChange, COOLDOWN_MS } from "./cooldown";

const last = new Date("2026-12-01T03:00:00Z");

describe("canChange", () => {
  it("null last change is always allowed", () => {
    expect(canChange(null, new Date("2026-12-01T00:00:00Z"))).toEqual({ ok: true });
  });
  it("one ms before 7 days is blocked with availableAt = last + 7d", () => {
    const now = new Date(last.getTime() + COOLDOWN_MS - 1);
    const r = canChange(last, now);
    expect(r).toEqual({ ok: false, availableAt: new Date(last.getTime() + COOLDOWN_MS) });
  });
  it("exactly 7 days is allowed", () => {
    expect(canChange(last, new Date(last.getTime() + COOLDOWN_MS))).toEqual({ ok: true });
  });
});
