import type { HTMLAttributes } from "react";

type CardProps = { highlighted?: boolean } & HTMLAttributes<HTMLDivElement>;

/** Surface panel. Highlighted: accent border (Arcade keeps its black border and drops an accent block shadow). */
export function Card({ highlighted = false, className = "", children, ...rest }: CardProps) {
  const edge = highlighted
    ? "border-accent theme-arcade:border-surface-border theme-arcade:shadow-[4px_4px_0_var(--accent)]"
    : "border-surface-border";
  return (
    <div
      className={`rounded-card border-(length:--border-width) bg-surface p-5 text-ink shadow-card ${edge} ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  );
}
