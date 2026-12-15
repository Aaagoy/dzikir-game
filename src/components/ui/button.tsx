import { LoaderCircle } from "lucide-react";
import type { ButtonHTMLAttributes, MouseEvent, Ref } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const BASE =
  "inline-flex min-h-11 min-w-11 select-none items-center whitespace-nowrap justify-center gap-2 rounded-control border-(length:--border-width) px-5 py-2 text-base font-semibold transition-[filter,transform,box-shadow] duration-150 ease-out disabled:cursor-not-allowed disabled:opacity-55 aria-disabled:cursor-not-allowed aria-disabled:opacity-55";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "border-transparent bg-accent text-on-accent hover:brightness-95 theme-arcade:border-surface-border",
  secondary: "border-surface-border bg-surface text-ink hover:brightness-97",
  ghost: "border-transparent bg-transparent text-ink hover:bg-surface/60",
  // Only for the final, irreversible step of a destructive flow (for example "Hapus akun permanen").
  danger: "border-transparent bg-danger text-surface hover:brightness-95 theme-arcade:border-surface-border",
};

// Arcade (DESIGN-SYSTEM §5, §7): a hard box shadow that the button "drops onto" while pressed. A loading button
// (aria-disabled) does not press. Written out in full (not derived) so Tailwind's source scanner sees every class.
const ARCADE_PRESS =
  "theme-arcade:shadow-card theme-arcade:enabled:not-aria-disabled:active:translate-x-1 theme-arcade:enabled:not-aria-disabled:active:translate-y-1 theme-arcade:enabled:not-aria-disabled:active:shadow-none";
const ARCADE_PRESS_LINK =
  "theme-arcade:shadow-card theme-arcade:active:translate-x-1 theme-arcade:active:translate-y-1 theme-arcade:active:shadow-none";

/** Class names of a button, for links that look like one (`<Link className={buttonClasses("primary")}>`). */
export function buttonClasses(variant: ButtonVariant, extra = ""): string {
  const press = variant === "ghost" ? "" : ARCADE_PRESS_LINK;
  return `${BASE} ${VARIANTS[variant]} ${press} ${extra}`.trim();
}

type ButtonProps = { variant: ButtonVariant; loading?: boolean; ref?: Ref<HTMLButtonElement> } & ButtonHTMLAttributes<HTMLButtonElement>;

/**
 * While `loading` the button stays focusable (`aria-disabled`, not `disabled`), so keyboard and screen reader focus is
 * not lost, but clicks do nothing: a submit button does not submit its form again (Enter in a field clicks it too).
 */
export function Button({ variant, loading = false, disabled, className = "", children, type = "button", onClick, ...rest }: ButtonProps) {
  const press = variant === "ghost" ? "" : ARCADE_PRESS;
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (loading) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };
  return (
    <button
      type={type}
      disabled={disabled}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      className={`${BASE} ${VARIANTS[variant]} ${press} ${className}`.trim()}
      onClick={handleClick}
      {...rest}
    >
      {loading && <LoaderCircle aria-hidden="true" className="size-5 shrink-0 motion-safe:animate-spin" />}
      {children}
    </button>
  );
}
