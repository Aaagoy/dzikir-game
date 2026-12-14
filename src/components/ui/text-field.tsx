import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from "react";

type TextFieldProps = {
  label: string;
  /** Shown under the field and announced at once (`role="alert"`); marks the field invalid. */
  error?: string | null;
  /** Help under the field. Changes are announced politely, so it can carry a live status too. */
  hint?: ReactNode;
  /** Extra content on the label row, at the end (for example a "Lupa password?" link). */
  labelAside?: ReactNode;
  ref?: Ref<HTMLInputElement>;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "children">;

/**
 * A labelled text input on `--surface` (DESIGN-SYSTEM §7, §9). The error and the hint are linked with
 * `aria-describedby`, error first. Minimum height 44 px.
 */
export function TextField({ label, error, hint, labelAside, id, className = "", ref, ...input }: TextFieldProps) {
  const autoId = useId();
  const inputId = id ?? `field-${autoId}`;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`.trim()}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={inputId} className="text-sm font-semibold text-ink">
          {label}
        </label>
        {labelAside}
      </div>
      <input
        id={inputId}
        ref={ref}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className="min-h-11 w-full min-w-0 rounded-control border-(length:--border-width) border-ink-muted bg-surface px-4 py-2 text-base text-ink caret-accent theme-arcade:caret-ink aria-invalid:border-danger"
        {...input}
      />
      {error && (
        <p id={errorId} role="alert" className="text-sm leading-snug font-semibold text-danger">
          {error}
        </p>
      )}
      {hint && (
        <div id={hintId} aria-live="polite" className="text-sm leading-snug text-ink-muted">
          {hint}
        </div>
      )}
    </div>
  );
}
