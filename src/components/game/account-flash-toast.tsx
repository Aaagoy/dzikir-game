"use client";

import { Toast } from "@/components/ui/toast";
import { useAccountFlash } from "@/lib/firebase/use-account-flash";

/**
 * The one-time message an account page left for a page that has no other place for it (for example "Akunmu sudah
 * dihapus." on the home page), floating at the top of the column until closed.
 */
export function AccountFlashToast() {
  const [flash, dismiss] = useAccountFlash();
  if (!flash) return null;
  return (
    <div className="fixed inset-x-0 top-4 z-10 mx-auto w-[min(30rem,calc(100vw-2rem))]">
      <Toast kind={flash.kind} onClose={dismiss}>
        {flash.message}
      </Toast>
    </div>
  );
}
