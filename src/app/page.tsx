import { ArrowRight, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { getLevel } from "@/content/levels";
import { AccountFlashToast } from "@/components/game/account-flash-toast";
import { Character } from "@/components/game/character";
import { FinishMarker } from "@/components/game/finish-marker";
import { HomeAccountLinks } from "@/components/game/home-account-links";
import { SkyDecor } from "@/components/game/sky-decor";
import { ThemePicker } from "@/components/game/theme-picker";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const FOOTER_LINK =
  "inline-flex min-h-11 items-center rounded-control px-3 text-sm font-semibold text-ink underline decoration-1 underline-offset-4 hover:decoration-2";

/**
 * Home. Static except for the account links, which read the sign-in state only: it waits for neither the speech model
 * nor Firestore. A top bar (name, Masuk/Daftar or Profil), the introduction with "Main sekarang", and the theme picker.
 * On a laptop (`lg`) a still of the play screen sits beside the introduction and the themes form one row.
 */
export default function Home() {
  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-app flex-col">
      <SkyDecor />
      <AccountFlashToast />
      <header className="relative flex min-h-16 items-center justify-between gap-3 px-5 pt-3 lg:px-10 lg:pt-6">
        <p className="text-xl font-bold text-ink theme-arcade:font-pixel theme-arcade:text-base">Jariyah</p>
        <HomeAccountLinks />
      </header>

      <div className="relative flex flex-1 flex-col gap-14 px-5 pt-8 pb-12 lg:gap-20 lg:px-10 lg:pt-14">
        <section className="mx-auto flex w-full max-w-phone flex-col gap-6 lg:grid lg:max-w-none lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:items-center lg:gap-16">
          <div className="flex flex-col gap-6">
            <h1 className="text-[32px] leading-tight font-bold text-balance text-ink lg:text-[40px] theme-arcade:font-pixel theme-arcade:text-2xl theme-arcade:leading-snug theme-arcade:lg:text-[32px]">
              Dzikir dengan suaramu, bacaan demi bacaan sampai finis.
            </h1>
            <p className="max-w-[60ch] text-base leading-relaxed text-ink lg:text-lg">
              Baca dzikir dengan suara, dari HP atau laptop. Perangkatmu mengenali setiap bacaan dan pesawatmu maju
              selangkah. Sampai di finis, kamu membaca faedah dzikir itu beserta dalilnya dari Majelis Tarjih
              Muhammadiyah. Gratis, tanpa iklan, untuk siapa saja.
            </p>

            {/* On a phone the plane on its track stands in for the play-screen still shown beside the text on a laptop. */}
            <div aria-hidden="true" className="flex items-end gap-2 py-2 lg:hidden">
              <Character />
              <span className="mb-3 h-2.5 flex-1 overflow-hidden rounded-control bg-track">
                <span className="block h-full w-2/5 rounded-control bg-track-fill" />
              </span>
              <FinishMarker />
            </div>

            <Link href="/main" className={buttonClasses("primary", "w-full text-lg sm:w-auto sm:self-start sm:px-10")}>
              Main sekarang
              <ArrowRight aria-hidden="true" className="size-5" />
            </Link>

            <Card className="flex items-start gap-3 p-4 lg:max-w-[32rem]">
              <ShieldCheck aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-success" />
              <div className="flex flex-col gap-1">
                <p className="text-base font-bold">Suaramu tidak pernah keluar dari perangkatmu.</p>
                <p className="text-sm text-ink-muted">
                  Bacaanmu dikenali langsung di perangkat ini. Tidak ada rekaman yang dikirim atau disimpan.
                </p>
              </div>
            </Card>
          </div>

          <PlayPreview />
        </section>

        <section aria-labelledby="judul-tema" className="mx-auto flex w-full max-w-phone flex-col gap-3 lg:max-w-none">
          <h2 id="judul-tema" className="text-lg font-bold text-ink theme-arcade:font-pixel theme-arcade:text-sm">
            Pilih tema
          </h2>
          <ThemePicker className="lg:grid-cols-4 lg:gap-4" />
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

/**
 * A still of the play screen (laptop only, decorative): level 1 from the level content, the plane a third of the way,
 * the lafal, and the count. Same type sizes as the real screen at `lg` (DESIGN-SYSTEM §4, §6).
 */
function PlayPreview() {
  const level = getLevel(1);
  const step = level?.steps[0];
  if (!level || !step) return null;
  return (
    <Card aria-hidden="true" className="hidden flex-col gap-8 p-8 lg:flex">
      <p className="text-sm font-semibold text-ink-muted">{`Lv ${level.id} · ${level.title}`}</p>
      <div className="flex items-end gap-2">
        <Character />
        <span className="mb-3 h-2.5 flex-1 overflow-hidden rounded-control bg-track">
          <span className="block h-full w-[36%] rounded-control bg-track-fill" />
        </span>
        <FinishMarker />
      </div>
      <div className="flex flex-col items-center gap-1 text-center">
        <p lang="ar" dir="rtl" className="font-arabic text-[56px] leading-[1.6] text-ink">
          {step.arabic}
        </p>
        <p className="text-base font-semibold text-ink">{step.latin}</p>
        <p className="text-sm text-ink-muted">{step.meaning}</p>
      </div>
      <div className="flex flex-col items-center gap-4">
        <p className="flex items-baseline gap-2 font-bold tabular-nums">
          <span className="text-[40px] leading-none text-accent theme-arcade-day:text-ink theme-arcade:font-pixel">12</span>
          <span className="text-2xl leading-none text-ink-muted">/ {step.repeat}</span>
        </p>
        <span className="inline-flex min-h-11 items-center gap-2 rounded-control border-(length:--border-width) border-surface-border bg-surface px-4 text-sm font-semibold text-ink shadow-card">
          <span className="size-2.5 rounded-control bg-success" />
          Mendengarkan…
        </span>
      </div>
    </Card>
  );
}
