import { CircleCheck } from "lucide-react";
import type { ReactNode } from "react";

/** A card's heading. */
export function SectionHeading({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 id={id} className="text-lg leading-snug font-bold text-balance theme-arcade:font-pixel theme-arcade:text-base">
      {children}
    </h2>
  );
}

/** A heading inside a card, above one setting. */
export function SubHeading({ children }: { children: ReactNode }) {
  return <h3 className="text-base leading-snug font-bold">{children}</h3>;
}

/** A short confirmation after a change, announced politely. */
export function SectionStatus({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="inline-flex items-center gap-1.5 text-sm leading-snug font-semibold text-success">
      <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
      {children}
    </p>
  );
}

/** An error about one setting, announced at once. */
export function SectionError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-sm leading-snug font-semibold text-danger">
      {children}
    </p>
  );
}

/** A line between the settings inside one card. */
export function Divider() {
  return <hr className="border-0 border-t-(length:--border-width) border-surface-border" />;
}
