import { LoaderCircle } from "lucide-react";
import type { ButtonHTMLAttributes, Ref } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost";

const BASE =
  "inline-flex min-h-11 min-w-11 select-none items-center whitespace-nowrap justify-center gap-2 rounded-control border-(length:--border-width) px-5 py-2 text-base font-semibold transition-[filter,transform,box-shadow] duration-150 ease-out disabled:cursor-not-allowed disabled:opacity-55 aria-disabled:cursor-not-allowed aria-disabled:opacity-55";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "border-transparent bg-accent text-on-accent hover:brightness-95 theme-arcade:border-surface-border",
  secondary: "border-surface-border bg-surface text-ink hover:brightness-97",
  ghost: "border-transparent bg-transparent text-ink hover:bg-surface/60",
};

// Arcade (DESIGN-SYSTEM §5, §7): a hard box shadow that the button "drops onto" while pressed.
// Written out in full (not derived) so Tailwind's source scanner sees every class.
const ARCADE_PRESS =
  "theme-arcade:shadow-card theme-arcade:enabled:active:translate-x-1 theme-arcade:enabled:active:translate-y-1 theme-arcade:enabled:active:shadow-none";
const ARCADE_PRESS_LINK =
  "theme-arcade:shadow-card theme-arcade:active:translate-x-1 theme-arcade:active:translate-y-1 theme-arcade:active:shadow-none";

/** Class names of a button, for links that look like one (`<Link className={buttonClasses("primary")}>`). */
export function buttonClasses(variant: ButtonVariant, extra = ""): string {
  const press = variant === "ghost" ? "" : ARCADE_PRESS_LINK;
  return `${BASE} ${VARIANTS[variant]} ${press} ${extra}`.trim();
}

type ButtonProps = { variant: ButtonVariant; loading?: boolean; ref?: Ref<HTMLButtonElement> } & ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({ variant, loading = false, disabled, className = "", children, type = "button", ...rest }: ButtonProps) {
  const press = variant === "ghost" ? "" : ARCADE_PRESS;
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${BASE} ${VARIANTS[variant]} ${press} ${className}`.trim()}
      {...rest}
    >
      {loading && <LoaderCircle aria-hidden="true" className="size-5 shrink-0 motion-safe:animate-spin" />}
      {children}
    </button>
  );
}
