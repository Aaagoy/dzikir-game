import type { ThemeName } from "@/lib/theme/resolve";

/**
 * Shows an illustration only under its theme, from the data-theme attribute the boot script sets before paint. This
 * avoids the Fajar-first flash a context-based switch would give while hydrating (the server always renders Fajar).
 */
export const THEME_GATE: Record<ThemeName, string> = {
  fajar: "theme-malam:hidden theme-arcade:hidden",
  malam: "hidden theme-malam:block",
  arcade: "hidden theme-arcade:block",
};

export const THEMES: readonly ThemeName[] = ["fajar", "malam", "arcade"];

/** One theme when given (fixed illustration), else all three gated by the active theme. */
export function themesToRender(theme: ThemeName | undefined): { theme: ThemeName; gate: string }[] {
  return theme ? [{ theme, gate: "" }] : THEMES.map((t) => ({ theme: t, gate: THEME_GATE[t] }));
}
