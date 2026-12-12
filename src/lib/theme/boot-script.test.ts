import { describe, expect, it } from "vitest";
import { THEME_BOOT_SCRIPT } from "./boot-script";
import { resolveTheme, THEME_STORAGE_KEY, type ThemePref } from "./resolve";

type Storage = { getItem(key: string): string | null };

/** Runs the boot script against fakes and returns the attributes it set on <html>. */
function runBoot(storage: Storage, local: Date) {
  const attrs: Record<string, string> = {};
  const document = { documentElement: { setAttribute: (k: string, v: string) => void (attrs[k] = v) } };
  // The script calls `new Date()`; the fake always returns the injected local time.
  const FakeDate = function () {
    return new Date(local.getTime());
  };
  new Function("document", "localStorage", "Date", THEME_BOOT_SCRIPT)(document, storage, FakeDate);
  return attrs;
}

const stored = (value: string | null): Storage => ({
  getItem: (key) => (key === THEME_STORAGE_KEY ? value : null),
});

const at = (hours: number, minutes: number) => new Date(2026, 11, 13, hours, minutes);

const cases: [ThemePref, number, number][] = [
  ["auto", 4, 29],
  ["auto", 4, 30],
  ["auto", 17, 59],
  ["auto", 18, 0],
  ["arcade", 12, 0],
  ["arcade", 23, 0],
  ["fajar", 23, 0],
];

describe("THEME_BOOT_SCRIPT", () => {
  it.each(cases)("agrees with resolveTheme for %s at %i.%i", (pref, h, m) => {
    const { theme, variant } = resolveTheme(pref, at(h, m));
    expect(runBoot(stored(pref), at(h, m))).toEqual({ "data-theme": theme, "data-variant": variant });
  });

  it.each<[string | null, string]>([
    [null, "nothing stored"],
    ["neon", "an unknown value"],
  ])("treats %s (%s) as auto", (value) => {
    expect(runBoot(stored(value), at(23, 0))).toEqual({ "data-theme": "malam", "data-variant": "night" });
    expect(runBoot(stored(value), at(12, 0))).toEqual({ "data-theme": "fajar", "data-variant": "day" });
  });

  it("falls back to auto when localStorage throws", () => {
    const throwing: Storage = {
      getItem: () => {
        throw new Error("SecurityError");
      },
    };
    expect(runBoot(throwing, at(23, 0))).toEqual({ "data-theme": "malam", "data-variant": "night" });
    expect(runBoot(throwing, at(12, 0))).toEqual({ "data-theme": "fajar", "data-variant": "day" });
  });
});
