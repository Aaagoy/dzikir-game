import { useId, type ComponentProps, type MouseEvent } from "react";
import { formatWibLongDate } from "@/lib/time/wib";
import { Button } from "./button";

type CooldownButtonProps = {
  /** When the change is allowed again; null = allowed now. Display only: the server decides (COOLDOWN). */
  availableAt: Date | null;
  /** Replaces the note under a locked button, for example the server's own COOLDOWN message. */
  note?: string;
} & ComponentProps<typeof Button>;

/**
 * A button for a change allowed once per 7 days (DESIGN-SYSTEM §7). While locked it stays focusable but does nothing
 * (`aria-disabled`), and a note under it, linked with `aria-describedby`, says when it opens again:
 * "Bisa diganti lagi pada Senin, 21 Des 2026". The note's region is always there, so a lock that arrives later (a 429
 * from the server) is announced.
 */
export function CooldownButton({ availableAt, note, onClick, loading, className = "", ...button }: CooldownButtonProps) {
  const noteId = `cooldown-${useId()}`;
  const locked = availableAt !== null;

  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    if (locked) {
      event.preventDefault(); // also keeps a submit button from submitting its form
      return;
    }
    onClick?.(event);
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      <Button
        {...button}
        loading={loading}
        className={className}
        onClick={handleClick}
        aria-disabled={locked || loading || undefined}
        aria-describedby={locked ? noteId : undefined}
      />
      <p id={noteId} aria-live="polite" className="text-sm leading-snug text-ink-muted empty:hidden">
        {locked ? (note ?? `Bisa diganti lagi pada ${formatWibLongDate(availableAt)}`) : null}
      </p>
    </div>
  );
}
