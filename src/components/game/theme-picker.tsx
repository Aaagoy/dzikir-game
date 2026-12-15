"use client";

import { Check } from "lucide-react";
import { useRef, type KeyboardEvent } from "react";
import type { ThemeName, ThemePref, ThemeVariant } from "@/lib/theme/resolve";
import { useTheme } from "@/lib/theme/theme-provider";
import { useSaveAccountTheme } from "@/lib/theme/use-account-theme";

type Sky = { theme: ThemeName; variant: ThemeVariant };

const OPTIONS: { pref: ThemePref; label: string; hint: string; skies: Sky[] }[] = [
  {
    pref: "auto",
    label: "Otomatis",
    hint: "Fajar 04.30–17.59, Malam selebihnya",
    skies: [
      { theme: "fajar", variant: "day" },
      { theme: "malam", variant: "night" },
    ],
  },
  { pref: "fajar", label: "Langit Fajar", hint: "Peach dan toska", skies: [{ theme: "fajar", variant: "day" }] },
  {
    pref: "malam",
    label: "Malam Berbintang",
    hint: "Biru tua dan emas",
    skies: [{ theme: "malam", variant: "night" }],
  },
  {
    pref: "arcade",
    label: "Arcade Pixel",
    hint: "Siang dan malam ikut jam",
    skies: [
      { theme: "arcade", variant: "day" },
      { theme: "arcade", variant: "night" },
    ],
  },
];

/** Mini preview drawn with the tokens of another theme, scoped by data-theme on the element (globals.css). */
function Preview({ skies }: { skies: Sky[] }) {
  return (
    <span aria-hidden="true" className="flex h-16 w-full overflow-hidden rounded-control">
      {skies.map((s) => (
        <span
          key={`${s.theme}-${s.variant}`}
          data-theme={s.theme}
          data-variant={s.variant}
          className="relative flex flex-1 items-center justify-center bg-linear-to-b from-sky-top via-sky-mid to-sky-bottom"
        >
          <span className="absolute inset-x-0 bottom-0 h-2 bg-ground" />
          <span className="relative h-6 w-10 rounded-card border-(length:--border-width) border-surface-border bg-surface shadow-card">
            <span className="absolute inset-x-1.5 top-1.5 h-1 rounded-control bg-ink" />
            <span className="absolute bottom-1.5 left-1.5 h-1 w-4 rounded-control bg-accent" />
          </span>
        </span>
      ))}
    </span>
  );
}

/**
 * The four theme choices as a radio group (WAI-ARIA pattern: arrow keys move and select, one tab stop). Two columns;
 * `className` adds to the grid (the home page uses four columns on a laptop).
 */
export function ThemePicker({ className = "" }: { className?: string }) {
  const { pref, setPref } = useTheme();
  const { onChange } = useSaveAccountTheme();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function choose(next: ThemePref) {
    setPref(next);
    onChange(next); // saved to the account too for a registered player
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (step === 0) return;
    e.preventDefault();
    const next = (index + step + OPTIONS.length) % OPTIONS.length;
    choose(OPTIONS[next].pref);
    refs.current[next]?.focus();
  }

  return (
    <div role="radiogroup" aria-label="Tema" className={`grid grid-cols-2 gap-3 ${className}`.trim()}>
      {OPTIONS.map((o, i) => {
        const checked = o.pref === pref;
        return (
          <button
            key={o.pref}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => choose(o.pref)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`flex min-h-11 flex-col gap-2 rounded-card border-(length:--border-width) bg-surface p-2 text-left text-ink shadow-card ${
              checked ? "border-ink" : "border-surface-border"
            }`}
          >
            <Preview skies={o.skies} />
            <span className="flex items-start justify-between gap-2">
              <span className="flex flex-col">
                <span className="text-sm font-semibold">{o.label}</span>
                <span className="text-xs text-ink-muted">{o.hint}</span>
              </span>
              {checked && <Check aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.5} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
