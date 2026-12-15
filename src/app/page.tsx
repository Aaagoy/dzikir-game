import { ArrowRight, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { AccountFlashToast } from "@/components/game/account-flash-toast";
import { Character } from "@/components/game/character";
import { FinishMarker } from "@/components/game/finish-marker";
import { SkyDecor } from "@/components/game/sky-decor";
import { ThemePicker } from "@/components/game/theme-picker";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const FOOTER_LINK =
  "inline-flex min-h-11 items-center rounded-control px-3 text-sm font-semibold text-ink underline decoration-1 underline-offset-4 hover:decoration-2";

/**
 * Home. Static: it waits for neither the speech model nor Firebase. One column on a phone; from `lg` (laptop) the
 * introduction and the start button on the left, the theme picker on the right.
 */
export default function Home() {
  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-app flex-col">
      <SkyDecor />
      <AccountFlashToast />
      <div className="relative mx-auto flex w-full max-w-phone flex-1 flex-col gap-12 px-5 pt-20 pb-12 lg:grid lg:max-w-none lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:content-center lg:items-center lg:gap-20 lg:px-10 lg:pt-16">
        <section className="flex flex-col gap-6 lg:max-w-[36rem]">
          <div className="flex flex-col gap-3">
            <h1 className="text-[40px] leading-tight font-bold text-ink theme-arcade:font-pixel theme-arcade:text-[32px]">
              Jariyah
            </h1>
            <p className="text-xl leading-snug font-semibold text-balance text-ink">
              Dzikir dengan suaramu, bacaan demi bacaan sampai finis.
            </p>
          </div>
          <p className="max-w-[60ch] text-base leading-relaxed text-ink">
            Baca dzikir dengan suara, dari HP atau laptop. Perangkatmu mengenali setiap bacaan dan pesawatmu maju
            selangkah. Sampai di finis, kamu membaca faedah dzikir itu beserta dalilnya dari Majelis Tarjih
            Muhammadiyah. Gratis, tanpa iklan, untuk siapa saja.
          </p>

          <div aria-hidden="true" className="flex items-end gap-2 py-2">
            <Character />
            <span className="mb-3 h-2.5 flex-1 overflow-hidden rounded-control bg-track">
              <span className="block h-full w-2/5 rounded-control bg-track-fill" />
            </span>
            <FinishMarker />
          </div>

          <Link href="/main" className={buttonClasses("primary", "w-full text-lg lg:w-auto lg:self-start lg:px-10")}>
            Main sekarang
            <ArrowRight aria-hidden="true" className="size-5" />
          </Link>

          <Card className="flex items-start gap-3 p-4">
            <ShieldCheck aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-success" />
            <div className="flex flex-col gap-1">
              <p className="text-base font-bold">Suaramu tidak pernah keluar dari perangkatmu.</p>
              <p className="text-sm text-ink-muted">
                Bacaanmu dikenali langsung di perangkat ini. Tidak ada rekaman yang dikirim atau disimpan.
              </p>
            </div>
          </Card>
        </section>

        <section aria-labelledby="judul-tema" className="flex flex-col gap-3 lg:rounded-card lg:bg-surface/40 lg:p-5">
          <h2 id="judul-tema" className="text-base font-bold text-ink theme-arcade:font-pixel theme-arcade:text-sm">
            Pilih tema
          </h2>
          <ThemePicker />
        </section>
      </div>
      <footer className="relative flex justify-center gap-2 px-5 pb-8">
        <Link href="/tentang" className={FOOTER_LINK}>
          Tentang
        </Link>
        <Link href="/privasi" className={FOOTER_LINK}>
          Privasi
        </Link>
      </footer>
    </main>
  );
}
