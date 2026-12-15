import type { Metadata } from "next";
import { ReadList, ReadPageFrame, ReadSection, ReadSteps, TextLink } from "@/components/game/read-page";
import { SiteNav } from "@/components/game/site-nav";
import { Card } from "@/components/ui/card";
import { CHAPTERS, LEVELS } from "@/content/levels";
import { TRIAL_MAX_LEVEL } from "@/lib/game/unlock";

export const metadata: Metadata = { title: "Tentang | Jariyah" };

const CHATHPT_URL = "https://hpt.muhammadiyah.or.id";
const TILAWA_URL = "https://github.com/yazinsai/tilawa";

/**
 * /tentang (PRD §4.9): how to play, the 20 levels with their references, where the sources come from, how the
 * recognizer works on the device, the model licence, and the limits of the anti-cheat checks (ARCHITECTURE §9).
 * Religious text here is only what levels.ts holds: level titles and `funfact.references` (AGENTS.md rule 2).
 */
export default function AboutPage() {
  return (
    <ReadPageFrame title="Tentang" nav={<SiteNav current="about" />}>
      <p className="text-lg leading-relaxed">
        Jariyah adalah game dzikir gratis untuk siapa saja. Kamu membaca dzikir dengan suara, perangkatmu (HP, laptop, atau
        komputer) mengenali setiap bacaan, dan pesawatmu maju sampai finis. Setelah itu kamu membaca faedah dzikir itu beserta rujukannya. Tanpa
        iklan dan tanpa fitur berbayar.
      </p>

      <ReadSection id="cara-bermain" title="Cara bermain">
        <ReadSteps>
          <li>Buka peta level dan pilih level yang sudah terbuka. Level terbuka berurutan, satu per satu.</li>
          <li>
            Tekan <strong>Mulai</strong>. Pada kali pertama, pengenal suara perlu dimuat dulu dan butuh waktu agak lama.
            Setelah itu browser meminta izin memakai mikrofon.
          </li>
          <li>Baca dzikir yang tampil dengan jelas. Setiap bacaan yang dikenali menambah hitungan dan memajukan pesawat.</li>
          <li>Kamu bisa jeda kapan saja. Level yang belum selesai tidak disimpan.</li>
          <li>
            Sampai di finis, kartu faedah muncul beserta rujukannya. Menyelesaikan minimal satu level dalam sehari (tanggal
            WIB) menjaga streak harianmu.
          </li>
          <li>
            Tamu bisa memainkan Lv 1–{TRIAL_MAX_LEVEL}. Daftar untuk membuka semua level, profil, dan leaderboard.
            Progresmu ikut tersimpan.
          </li>
        </ReadSteps>
      </ReadSection>

      <ReadSection id="level" title="Level dan rujukannya">
        <p>Judul dan rujukan setiap level, sama dengan yang tampil di kartu faedah setelah level itu selesai.</p>
        <div className="flex flex-col gap-4 pt-1">
          {([1, 2, 3, 4] as const).map((chapter) => (
            <section key={chapter} aria-labelledby={`tentang-bab-${chapter}`}>
              <Card className="flex flex-col gap-3 p-4">
                <h3
                  id={`tentang-bab-${chapter}`}
                  className="text-base leading-snug font-bold theme-arcade:font-pixel theme-arcade:text-sm"
                >
                  {`Bab ${chapter} · ${CHAPTERS[chapter]}`}
                </h3>
                <ul className="flex flex-col divide-y divide-surface-border">
                  {LEVELS.filter((l) => l.chapter === chapter).map((level) => (
                    <li key={level.id} className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0">
                      <span className="text-base leading-snug font-semibold">{`Lv ${level.id} · ${level.title}`}</span>
                      <span className="text-sm leading-snug text-ink-muted">
                        <span className="sr-only">Rujukan: </span>
                        {level.funfact.references.join(" · ")}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            </section>
          ))}
        </div>
      </ReadSection>

      <ReadSection id="sumber" title="Sumber dalil">
        <p>
          Faedah dan rujukan setiap level diambil dari arsip Majelis Tarjih dan Tajdid Pimpinan Pusat Muhammadiyah, yang
          ditelusuri lewat <TextLink href={CHATHPT_URL}>ChatHPT (hpt.muhammadiyah.or.id)</TextLink>. Teks faedah mengikuti
          redaksi naskah Tarjih.
        </p>
        <p>
          Nomor hadits mengikuti edisi yang dipakai naskah Tarjih, jadi bisa berbeda dengan edisi lain. Beberapa level
          memakai bilangan yang tidak disebut dalam haditsnya. Bilangan itu hanya target di game ini, dan kartu faedah level
          itu menyebutkannya.
        </p>
      </ReadSection>

      <ReadSection id="pengenal-suara" title="Pengenal suara di perangkatmu">
        <p>
          Bacaanmu dikenali sepenuhnya di browser perangkatmu. Suara dari mikrofon diolah di memori oleh model pengenal suara,
          yang diunduh sekali saat pertama kali menekan Mulai lalu disimpan di cache browser.
        </p>
        <ReadList>
          <li>Yang keluar dari pengenal suara hanya kabar bahwa satu bacaan dikenali.</li>
          <li>Suara, rekaman, teks bacaan, dan skor pengenalan tidak pernah dikirim atau disimpan.</li>
          <li>Mikrofon hanya menyala selama level berjalan, dan mati saat kamu jeda, keluar, atau sampai di finis.</li>
          <li>Pengenal suara menghitung bacaan, bukan menilai tajwid.</li>
        </ReadList>
      </ReadSection>

      <ReadSection id="lisensi" title="Lisensi model">
        <p>
          Model pengenal suara berasal dari proyek <TextLink href={TILAWA_URL}>Tilawa di GitHub</TextLink>. Model itu
          berlisensi NPL-1.2 untuk pemakaian non-komersial. Karena itu Jariyah tetap gratis, tanpa iklan, dan tanpa fitur
          berbayar.
        </p>
      </ReadSection>

      <ReadSection id="anti-curang" title="Batas pemeriksaan kecurangan">
        <p>
          Server mencatat kapan level dimulai dan menolak hasil yang selesai terlalu cepat untuk dibaca dengan wajar. Batas
          tiga level untuk tamu, urutan level, jeda tujuh hari untuk ganti nickname dan foto, serta streak juga diputuskan
          server dengan jam server (WIB), bukan jam perangkatmu.
        </p>
        <p>
          Meski begitu, kecurangan tetap mungkin, misalnya aplikasi tiruan yang menunggu cukup lama sebelum melapor selesai.
          Ini batas yang diterima dengan sadar: memeriksa bacaan di server berarti mengirim suaramu, dan itu tidak dilakukan.
          Leaderboard dimaksudkan sebagai penyemangat.
        </p>
      </ReadSection>

      <p className="text-sm text-ink-muted">
        Data apa yang disimpan dan cara menghapusnya ada di halaman <TextLink href="/privasi">Privasi</TextLink>.
      </p>
    </ReadPageFrame>
  );
}
