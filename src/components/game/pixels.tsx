/** Draws a pixel grid as crisp SVG rects. Each row is a string; each char maps to a fill class (or "." = empty). */
export function Pixels({ rows, fills, size = 1 }: { rows: readonly string[]; fills: Record<string, string>; size?: number }) {
  return rows.flatMap((row, y) =>
    [...row].flatMap((ch, x) =>
      fills[ch] ? [<rect key={`${x}-${y}`} x={x * size} y={y * size} width={size} height={size} className={fills[ch]} />] : [],
    ),
  );
}
