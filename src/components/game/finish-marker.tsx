import type { ThemeName } from "@/lib/theme/resolve";
import { Pixels } from "./pixels";
import { themesToRender } from "./theme-gate";

const SIZE = "size-10 shrink-0";

function Mosque({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false" className={className}>
      <g className="fill-ink-muted">
        <path d="M18.6 2.5 h0.8 v5.5 h-0.8 Z" />
        <path d="M7 27 C7 18 15 14.5 19 9 C23 14.5 31 18 31 27 Z" />
        <rect x="5" y="27" width="28" height="11" />
        <rect x="34" y="13" width="4" height="25" />
        <path d="M33.5 13 L36 6.5 L38.5 13 Z" />
      </g>
      <path d="M16 38 V33 C16 31 22 31 22 33 V38 Z" className="fill-sky-bottom" />
    </svg>
  );
}

function OctagramStar({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false" className={className}>
      <g className="fill-accent">
        <rect x="9" y="9" width="22" height="22" />
        <rect x="9" y="9" width="22" height="22" transform="rotate(45 20 20)" />
      </g>
    </svg>
  );
}

// p = pole, k = dark check, w = light check. Drawn at 2 px per pixel in a 40×40 box.
const PIXEL_FLAG = [
  "pp............",
  "ppkkwwkkwwkk..",
  "ppkkwwkkwwkk..",
  "ppwwkkwwkkww..",
  "ppwwkkwwkkww..",
  "ppkkwwkkwwkk..",
  "ppkkwwkkwwkk..",
  "pp............",
] as const;

function PixelFlag({ className }: { className: string }) {
  const rows = [...PIXEL_FLAG, ...Array.from({ length: 11 }, () => "pp............")];
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false" shapeRendering="crispEdges" className={className}>
      <g transform="translate(8 1)">
        <Pixels rows={rows} size={2} fills={{ p: "fill-ink", k: "fill-ink", w: "fill-surface" }} />
      </g>
    </svg>
  );
}

const DRAW: Record<ThemeName, (p: { className: string }) => React.ReactNode> = {
  fajar: Mosque,
  malam: OctagramStar,
  arcade: PixelFlag,
};

/** Finish marker at the end of the track; without `theme` it follows the active theme (CSS-gated). Decorative. */
export function FinishMarker({ theme }: { theme?: ThemeName }) {
  return themesToRender(theme).map(({ theme: t, gate }) => {
    const Draw = DRAW[t];
    return <Draw key={t} className={`${SIZE} ${gate}`} />;
  });
}
