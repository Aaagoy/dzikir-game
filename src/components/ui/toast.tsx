import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import type { ReactNode } from "react";

export type ToastKind = "info" | "success" | "error";

const ICONS = { info: Info, success: CircleCheck, error: CircleAlert } as const;
const ICON_COLOR: Record<ToastKind, string> = { info: "text-ink-muted", success: "text-success", error: "text-danger" };

type ToastProps = { kind: ToastKind; children: ReactNode; onClose?: () => void; className?: string };

/**
 * A short message on a surface. Errors are announced at once (role="alert"), the rest politely. The caller decides
 * where it sits on screen and when it goes away.
 */
export function Toast({ kind, children, onClose, className = "" }: ToastProps) {
  const Icon = ICONS[kind];
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-card border-(length:--border-width) border-surface-border bg-surface py-2 pr-2 pl-4 text-sm text-ink shadow-card ${className}`.trim()}
    >
      <Icon aria-hidden="true" className={`mt-2.5 size-5 shrink-0 ${ICON_COLOR[kind]}`} />
      <p className="flex-1 py-2.5 leading-snug">{children}</p>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-control text-ink-muted hover:text-ink"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      )}
    </div>
  );
}
