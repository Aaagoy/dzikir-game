import type { ThemeName } from "@/lib/theme/resolve";
import { Pixels } from "./pixels";
import { themesToRender } from "./theme-gate";

const LAYER = "pointer-events-none absolute inset-0";
/** Clouds and stars keep to the first screen: on a long page (home) a percentage of the whole height lands behind text. */
const SKY = "pointer-events-none absolute inset-x-0 top-0 h-dvh max-h-[56rem]";

const CLOUD = "M18 44 C6 44 2 34 10 28 C8 16 24 10 34 18 C38 6 60 2 70 14 C80 8 96 12 96 26 C110 24 118 36 110 44 Z";

function SoftClouds({ className }: { className: string }) {
  const clouds = [
    "left-[4%] top-[7%] w-28 opacity-80",
    "right-[6%] top-[15%] w-20 opacity-70",
    "left-[58%] top-[30%] w-14 opacity-60",
  ];
  return (
    <div className={`${SKY} ${className}`}>
      {clouds.map((c) => (
        <svg key={c} viewBox="0 0 120 48" aria-hidden="true" focusable="false" className={`absolute ${c}`}>
          <path d={CLOUD} className="fill-surface" />
        </svg>
      ))}
    </div>
  );
}

// [left %, top %, size class, opacity class]: hand-placed so stars stay clear of the middle of the screen.
const STARS: readonly [number, number, string, string][] = [
  [6, 6, "size-1", "opacity-80"],
  [18, 14, "size-0.5", "opacity-60"],
  [31, 4, "size-1", "opacity-70"],
  [44, 11, "size-0.5", "opacity-90"],
  [57, 7, "size-1", "opacity-60"],
  [71, 18, "size-0.5", "opacity-80"],
  [88, 26, "size-1", "opacity-70"],
  [9, 24, "size-0.5", "opacity-70"],
  [24, 31, "size-1", "opacity-50"],
  [63, 28, "size-0.5", "opacity-60"],
  [93, 9, "size-0.5", "opacity-90"],
  [4, 40, "size-1", "opacity-50"],
  [95, 44, "size-0.5", "opacity-60"],
  [38, 22, "size-0.5", "opacity-50"],
];

function StarsAndMoon({ className }: { className: string }) {
  return (
    <div className={`${SKY} ${className}`}>
      {STARS.map(([left, top, size, opacity]) => (
        <span
          key={`${left}-${top}`}
          className={`absolute rounded-full bg-ink ${size} ${opacity}`}
          style={{ left: `${left}%`, top: `${top}%` }}
        />
      ))}
      <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false" className="absolute right-[9%] top-[12%] size-11">
        <path d="M24 4 A16 16 0 1 0 24 36 A13 13 0 1 1 24 4 Z" className="fill-accent" />
      </svg>
    </div>
  );
}

const PIXEL_CLOUD = ["...####.....", ".########.##", "############", ".##########."] as const;

function PixelSky({ className }: { className: string }) {
  const clouds = ["left-[5%] top-[8%] w-24", "right-[8%] top-[17%] w-16", "left-[52%] top-[32%] w-12"];
  return (
    <div className={`${LAYER} ${className}`}>
      <div className={SKY}>
        {clouds.map((c) => (
          <svg key={c} viewBox="0 0 12 4" aria-hidden="true" focusable="false" shapeRendering="crispEdges" className={`absolute ${c}`}>
            <Pixels rows={PIXEL_CLOUD} fills={{ "#": "fill-surface" }} />
          </svg>
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-0 h-12 border-t-(length:--border-width) border-surface-border bg-ground" />
    </div>
  );
}

const DRAW: Record<ThemeName, (p: { className: string }) => React.ReactNode> = {
  fajar: SoftClouds,
  malam: StarsAndMoon,
  arcade: PixelSky,
};

/**
 * Sky decoration behind the play screen: soft clouds (Fajar), stars and a crescent (Malam), pixel clouds and ground
 * (Arcade). Place it inside a `relative` container; it fills it and never takes pointer events.
 */
export function SkyDecor({ theme }: { theme?: ThemeName }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {themesToRender(theme).map(({ theme: t, gate }) => {
        const Draw = DRAW[t];
        return <Draw key={t} className={gate} />;
      })}
    </div>
  );
}
