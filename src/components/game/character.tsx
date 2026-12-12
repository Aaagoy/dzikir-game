import { useId } from "react";
import type { ThemeName } from "@/lib/theme/resolve";
import { Pixels } from "./pixels";
import { themesToRender } from "./theme-gate";

// The character is an object (a plane), never a living being (DESIGN-SYSTEM §2). 48 px wide, nose to the right.
const SIZE = "w-12 shrink-0 overflow-visible";

function PaperPlane({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 48 32" aria-hidden="true" focusable="false" className={`${className} h-8`}>
      <path d="M2 14 L46 3 L17 19 Z" className="fill-surface stroke-ink" strokeWidth={1.5} strokeLinejoin="round" />
      <path d="M17 19 L46 3 L24 29 Z" className="fill-track stroke-ink" strokeWidth={1.5} strokeLinejoin="round" />
      <path d="M17 19 L24 29 L19 23 Z" className="fill-ink-muted stroke-ink" strokeWidth={1.5} strokeLinejoin="round" />
    </svg>
  );
}

function LanternPlane({ className }: { className: string }) {
  const id = useId();
  const trail = `${id}-trail`;
  const glow = `${id}-glow`;
  return (
    <svg viewBox="0 0 48 32" aria-hidden="true" focusable="false" className={`${className} h-8`}>
      <defs>
        <linearGradient id={trail} x1="-40" y1="0" x2="10" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" style={{ stopColor: "var(--track-fill)", stopOpacity: 0 }} />
          <stop offset="1" style={{ stopColor: "var(--track-fill)", stopOpacity: 1 }} />
        </linearGradient>
        <filter id={glow} x="-50%" y="-200%" width="200%" height="500%">
          <feGaussianBlur stdDeviation="2" />
        </filter>
      </defs>
      {/* Gold light trail: the one place, with the progress fill, where Malam may glow (DESIGN-SYSTEM §5). */}
      <path d="M-40 16 L10 16" stroke={`url(#${trail})`} strokeWidth={5} strokeLinecap="round" filter={`url(#${glow})`} />
      <path d="M-40 16 L10 16" stroke={`url(#${trail})`} strokeWidth={1.5} strokeLinecap="round" />
      <path
        d="M8 14.5 H40 C44 14.5 46 15.2 46 16 C46 16.8 44 17.5 40 17.5 H8 Z M22 14.5 L15 3 H19.5 L31 14.5 Z M22 17.5 L15 29 H19.5 L31 17.5 Z M10 14.5 L5 7 H8 L14 14.5 Z M10 17.5 L5 25 H8 L14 17.5 Z"
        className="fill-accent"
      />
    </svg>
  );
}

// Seen from above, nose to the right. o = outline (ink), b = body (accent), w = cockpit (surface). 3 px per pixel.
const PIXEL_PLANE = [
  "......oo........",
  "......obo.......",
  "oo....obbo......",
  "obooooobbbooooo.",
  "obbbbbbbbbbbwwbo",
  "obbbbbbbbbbbwwbo",
  "obbbbbbbbbbbbbbo",
  "obooooobbbooooo.",
  "oo....obbo......",
  "......obo.......",
  "......oo........",
] as const;

function PixelPlane({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 48 33" aria-hidden="true" focusable="false" shapeRendering="crispEdges" className={`${className} h-[33px]`}>
      <Pixels rows={PIXEL_PLANE} size={3} fills={{ o: "fill-ink", b: "fill-accent", w: "fill-surface" }} />
    </svg>
  );
}

const DRAW: Record<ThemeName, (p: { className: string }) => React.ReactNode> = {
  fajar: PaperPlane,
  malam: LanternPlane,
  arcade: PixelPlane,
};

/** The player's plane for a theme; without `theme` it follows the active theme (CSS-gated). Decorative. */
export function Character({ theme }: { theme?: ThemeName }) {
  return themesToRender(theme).map(({ theme: t, gate }) => {
    const Draw = DRAW[t];
    return <Draw key={t} className={`${SIZE} ${gate}`} />;
  });
}
