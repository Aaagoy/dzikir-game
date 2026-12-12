/** Player's theme choice. `auto` follows the phone clock (ARCHITECTURE §8). */
export type ThemePref = "auto" | "fajar" | "malam" | "arcade";

export type ThemeName = "fajar" | "malam" | "arcade";
export type ThemeVariant = "day" | "night";
export type ResolvedTheme = { theme: ThemeName; variant: ThemeVariant };

export const THEME_PREFS: readonly ThemePref[] = ["auto", "fajar", "malam", "arcade"];

export const THEME_STORAGE_KEY = "jariyah:theme";

/** Day starts at 04.30 (minute 270) and ends after 17.59 (minute 1079). */
export const DAY_START_MINUTE = 4 * 60 + 30;
export const DAY_END_MINUTE = 17 * 60 + 59;

export function isThemePref(value: unknown): value is ThemePref {
  return typeof value === "string" && (THEME_PREFS as readonly string[]).includes(value);
}

/** Day by the local clock of `local` (the phone's time zone, not UTC). */
export function isDaytime(local: Date): boolean {
  const minute = local.getHours() * 60 + local.getMinutes();
  return minute >= DAY_START_MINUTE && minute <= DAY_END_MINUTE;
}

export function resolveTheme(pref: ThemePref, local: Date): ResolvedTheme {
  switch (pref) {
    case "fajar":
      return { theme: "fajar", variant: "day" };
    case "malam":
      return { theme: "malam", variant: "night" };
    case "arcade":
      return { theme: "arcade", variant: isDaytime(local) ? "day" : "night" };
    case "auto":
      return isDaytime(local) ? { theme: "fajar", variant: "day" } : { theme: "malam", variant: "night" };
  }
}
