"use client";

import { Download, Wifi } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, type SyntheticEvent } from "react";
import { Button } from "@/components/ui/button";

type ModelDownloadDialogProps = { open: boolean; sizeMb: number; onConfirm(): void; onCancel(): void };

/**
 * Asks before downloading the speech model. A native modal <dialog> (showModal) makes the rest of the page inert,
 * so keyboard focus stays inside. The caller owns `open`: Escape, "Batal" and any close the browser forces all end in
 * one onCancel call. The backdrop colour is the theme's --scrim, set on dialog::backdrop in globals.css.
 */
export function ModelDownloadDialog({ open, sizeMb, onConfirm, onCancel }: ModelDownloadDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  // What the caller last asked for; cleared on cancel so a cancel followed by a close event reports only once.
  const wantOpen = useRef(open);
  const onCancelRef = useRef(onCancel);
  const id = useId();

  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  useEffect(() => {
    wantOpen.current = open;
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal?.();
      // autoFocus only applies to server-rendered markup; on a client mount showModal() would focus "Batal".
      confirmRef.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Next keeps a left page in <Activity mode="hidden">, where passive effects do not run: close the modal before the page
  // is hidden, or it would stay in the top layer and keep the visible page inert.
  useLayoutEffect(() => {
    const dialog = ref.current;
    return () => {
      if (dialog?.open) dialog.close?.();
    };
  }, []);

  function cancel() {
    if (!wantOpen.current) return;
    wantOpen.current = false;
    onCancelRef.current();
  }

  // A "close" queued by an earlier close() (Strict Mode's extra cleanup) can arrive after showModal() reopened the
  // dialog; only a close that left the dialog closed is the browser closing it.
  function onDialogClose() {
    if (ref.current?.open) return;
    cancel();
  }

  function onDialogCancel(e: SyntheticEvent<HTMLDialogElement>) {
    e.preventDefault(); // Escape: keep it open until the caller sets open=false
    cancel();
  }

  return (
    <dialog
      ref={ref}
      onCancel={onDialogCancel}
      onClose={onDialogClose}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-body`}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-card border-(length:--border-width) border-surface-border bg-surface p-0 text-ink shadow-card"
    >
      <div className="flex flex-col gap-4 p-6">
        <h2 id={`${id}-title`} className="flex items-center gap-2 text-lg font-bold theme-arcade:font-pixel theme-arcade:text-base">
          <Download aria-hidden="true" className="size-5 shrink-0" />
          Unduh pengenal suara
        </h2>
        <div id={`${id}-body`} className="flex flex-col gap-3 text-base">
          <p>
            Untuk mengenali bacaanmu, game ini perlu mengunduh model sekitar{" "}
            <strong className="font-bold tabular-nums">{sizeMb} MB</strong> sekali saja. Setelah itu model tersimpan
            di perangkat ini.
          </p>
          <p className="flex items-start gap-2 text-sm text-ink-muted">
            <Wifi aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>Kalau memakai data seluler, unduhan ini memakai kuota. Sebaiknya pakai Wi-Fi.</span>
          </p>
        </div>
        <div className="flex flex-wrap-reverse justify-end gap-3 pt-1">
          <Button variant="ghost" onClick={cancel}>
            Batal
          </Button>
          <Button ref={confirmRef} variant="primary" onClick={onConfirm}>
            Unduh {sizeMb} MB
          </Button>
        </div>
      </div>
    </dialog>
  );
}
