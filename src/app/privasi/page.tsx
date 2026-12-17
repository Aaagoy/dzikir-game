import type { Metadata } from "next";
import { ReadList, ReadPageFrame, ReadSection, ReadSteps, TextLink } from "@/components/game/read-page";

export const metadata: Metadata = { title: "Privasi | Jariyah" };

/**
 * /privasi (PRD §4.9): the privacy policy in plain words, like any other app's. It names no technology, provider,
 * storage key or framework (owner's call, 15 Dec 2026); the facts behind it are in ARCHITECTURE §5 and must stay true:
 * users/{uid}, leaderboard/{uid}, nicknames/{lower}, mergeTickets, the sign-in service, the browser's local storage
 * (theme, sound, one-time message), the cached speech model, and where things run (Jakarta database, Singapore server).
 */
export default function PrivacyPage() {
  return (
    <ReadPageFrame title="Privasi">
      <p className="text-lg leading-relaxed">
        Suaramu tidak pernah keluar dari perangkatmu. Kebijakan ini menjelaskan data apa yang disimpan saat kamu memakai
        Jariyah, untuk apa, siapa yang bisa melihatnya, dan cara menghapusnya.
      </p>

      <ReadSection id="suara" title="Suara dan bacaanmu">
        <p>
          Bacaanmu dikenali langsung di perangkatmu. Mikrofon hanya menyala selama level berjalan, dan mati saat kamu jeda,
          keluar, atau sampai di finis.
        </p>
        <ReadList>
          <li>Suaramu, rekaman, atau potongan audio apa pun tidak pernah dikirim atau disimpan.</li>
          <li>Teks hasil pengenalan bacaan dan skornya juga tidak pernah dikirim atau disimpan.</li>
          <li>Yang dikirim ke server hanya level yang kamu mulai dan kabar saat level itu selesai, untuk mencatat progresmu.</li>
        </ReadList>
      </ReadSection>

      <ReadSection id="disimpan" title="Data yang kami simpan">
        <h3 className="pt-2 text-base font-bold">Semua pemain, termasuk tamu</h3>
        <ReadList>
          <li>Kode pemain acak. Tamu tidak punya nama atau email.</li>
          <li>Level yang sudah selesai, kapan pertama dan terakhir kali, serta berapa kali.</li>
          <li>Total bacaan dan streak: sekarang, terbaik, dan tanggal aktif menurut WIB.</li>
          <li>Level yang sedang dimainkan beserta jam mulainya, untuk memastikan permainan berjalan wajar.</li>
          <li>Hasil level terakhir, supaya hasil yang terkirim dua kali tidak dihitung dua kali.</li>
          <li>Kapan data pemain dibuat dan terakhir diubah.</li>
        </ReadList>
        <h3 className="pt-2 text-base font-bold">Pemain terdaftar, ditambah</h3>
        <ReadList>
          <li>Email. Password-mu disimpan secara aman oleh layanan login kami, dan Jariyah tidak pernah bisa melihatnya.</li>
          <li>
            Kalau masuk dengan Google, layanan login kami menerima nama, email, dan foto akun Google yang kamu bagikan.
            Jariyah hanya memakai emailnya, untuk ditampilkan di profilmu.
          </li>
          <li>Nickname, foto profil kalau kamu memasangnya (gambar kecil 256×256), dan kapan keduanya terakhir diganti.</li>
          <li>Pilihan tema dan pilihan sembunyi dari leaderboard.</li>
          <li>Catatan pemakaian nickname, supaya satu nickname hanya dipakai satu pemain.</li>
        </ReadList>
      </ReadSection>

      <ReadSection id="terlihat" title="Yang bisa dilihat orang lain">
        <p>
          Leaderboard bisa dibaca siapa saja. Isinya nickname, streak sekarang dan terbaik, total bacaan, tanggal terakhir
          aktif, dan tanggal streak dimulai. Hanya pemain terdaftar yang punya nickname dan tidak menyalakan &ldquo;Sembunyikan
          aku dari leaderboard&rdquo; di profil yang tampil di sana.
        </p>
        <p>Email dan foto profil tidak ditampilkan ke pemain lain. Foto tidak pernah tampil di leaderboard.</p>
      </ReadSection>

      <ReadSection id="tidak-dikumpulkan" title="Yang tidak kami kumpulkan">
        <ReadList>
          <li>Lokasimu dan kontak di perangkatmu.</li>
          <li>Iklan, pelacak, atau analitik pihak ketiga. Tidak ada yang dipasang.</li>
        </ReadList>
        <p>Data pemain tidak dijual dan tidak dibagikan untuk iklan.</p>
      </ReadSection>

      <ReadSection id="penyimpanan" title="Tempat data disimpan">
        <p>
          Data disimpan dan diproses oleh penyedia layanan cloud, di pusat data Indonesia dan Singapura. Data
          login dikelola penyedia layanan login di pusat datanya. Hanya server Jariyah yang bisa mengubah data pemain;
          dari aplikasi, kamu hanya bisa membaca datamu sendiri dan leaderboard.
        </p>
        <p>
          Seperti di situs mana pun, alamat IP-mu ikut terkirim bersama setiap permintaan. Jariyah tidak menyimpannya.
          Penyedia layanan kami memprosesnya untuk menjalankan dan mengamankan layanan. Kalau ada gangguan, server mencatat
          galat teknis tanpa audio, email, atau isi permintaan.
        </p>
      </ReadSection>

      <ReadSection id="perangkat" title="Yang disimpan di perangkatmu">
        <ReadList>
          <li>Pilihan tema dan saklar Suara finis.</li>
          <li>Sesi login, supaya kamu tetap masuk, juga sebagai tamu.</li>
          <li>Data pengenal suara, supaya level berikutnya bisa dimulai lebih cepat.</li>
          <li>Tanda bahwa kamu sudah pernah menyelesaikan level, supaya Main sekarang membawamu ke peta level.</li>
          <li>Pesan sekali tampil setelah masuk atau hapus akun. Pesan ini hilang saat tab ditutup.</li>
        </ReadList>
        <p>
          Semuanya bisa dihapus lewat pengaturan data situs di browser. Sebagai tamu, menghapus data situs berarti progres
          tamumu tidak bisa dipulihkan.
        </p>
      </ReadSection>

      <ReadSection id="gabung" title="Saat progres tamu digabung">
        <p>
          Kalau tamu masuk ke akun yang sudah ada, progres tamu digabung ke akun itu lalu data tamunya dihapus. Catatan
          singkat penggabungan (kode pemain tamu dan waktunya) tetap disimpan, juga setelah akun dihapus. Data tamu yang
          tidak pernah mendaftar belum dihapus otomatis.
        </p>
      </ReadSection>

      <ReadSection id="hapus-akun" title="Menghapus akun">
        <ReadSteps>
          <li>
            Buka <TextLink href="/profil">Profil</TextLink>, lalu tekan <strong>Hapus akun</strong>.
          </li>
          <li>
            Ketik <strong>HAPUS</strong>.
          </li>
          <li>Masuk ulang dengan password atau akun Google-mu.</li>
        </ReadSteps>
        <p>
          Profil (nickname dan foto), progres, streak, catatan nickname, baris leaderboard, dan akun login-mu dihapus
          permanen dan tidak bisa dibatalkan. Setelah itu kamu bermain lagi sebagai tamu baru. Pilihan tema dan suara di
          perangkatmu tetap ada sampai kamu menghapusnya lewat browser.
        </p>
        <p>
          Kalau hanya tidak ingin tampil di leaderboard, cukup nyalakan &ldquo;Sembunyikan aku dari leaderboard&rdquo; di
          profil.
        </p>
      </ReadSection>

      <p className="text-sm text-ink-muted">
        Kalau kebijakan ini berubah, halaman ini diperbarui. Terakhir diperbarui 17 Desember 2026.
      </p>
    </ReadPageFrame>
  );
}
