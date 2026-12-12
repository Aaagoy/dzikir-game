import { describe, expect, it } from "vitest";
import { addDays, toWibDate } from "./wib";

describe("toWibDate", () => {
  it("stays on the same day just before midnight WIB", () => {
    expect(toWibDate(new Date("2026-12-12T16:59:59Z"))).toBe("2026-12-12");
  });
  it("rolls over at 00:00 WIB (17:00 UTC)", () => {
    expect(toWibDate(new Date("2026-12-12T17:00:00Z"))).toBe("2026-12-13");
  });
});

describe("addDays", () => {
  it("crosses the year boundary", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("goes back across a month end", () => {
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });
  it("returns the same date for 0", () => {
    expect(addDays("2026-12-13", 0)).toBe("2026-12-13");
  });
});
