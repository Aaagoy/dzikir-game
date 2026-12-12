import { describe, expect, it } from "vitest";
import { parseLevelId } from "./level-id";

describe("parseLevelId", () => {
  it("accepts the ids of existing levels", () => {
    expect(parseLevelId("1")).toBe(1);
    expect(parseLevelId("20")).toBe(20);
  });

  it("rejects ids outside 1-20", () => {
    expect(parseLevelId("0")).toBeNull();
    expect(parseLevelId("21")).toBeNull();
    expect(parseLevelId("-1")).toBeNull();
  });

  it("rejects anything that is not a plain decimal id", () => {
    for (const raw of ["", "01", "1.0", "1e1", " 1", "abc", "0x1", "１"]) expect(parseLevelId(raw)).toBeNull();
  });
});
