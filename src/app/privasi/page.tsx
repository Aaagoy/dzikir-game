import type { Metadata } from "next";
import { Code, ReadList, ReadPageFrame, ReadSection, ReadSteps, TextLink } from "@/components/game/read-page";

export const metadata: Metadata = { title: "Privasi | Jariyah" };

/**
 * /privasi (PRD §4.9): what is stored and where (ARCHITECTURE §5), what never is, what stays in the browser, and how
 * to delete the account. Keep it in step with the code: users/{uid}, leaderboard/{uid}, nicknames/{lower},
 * mergeTickets, Firebase Auth, localStorage `jariyah:theme` and `jariyah:sound`, sessionStorage
 * `jariyah:account-flash`, the model in Cache Storage, and where things run (Firestore asia-southeast2, Vercel sin1).
 */
export default function PrivacyPage() {
  return (
    <ReadPageFrame title="Privasi">
      <p className="text-lg leading-relaxed">
        Suaramu tidak pernah keluar dari HP-mu. Halaman ini menjelaskan data apa saja yang disimpan Jariyah, di mana, siapa
        yang bisa melihatnya, dan cara menghapusnya.
      </p>

      <ReadSection id="tidak-disimpan" title="Yang tidak pernah dikirim atau disimpan">
        <ReadList>
          <li>Suaramu, rekaman, atau potongan audio apa pun.</li>
          <li>Teks hasil pengenalan bacaan dan skor pengenalannya.</li>
          <li>Lokasimu.</li>
          <li>Analitik, pelacak, atau iklan pihak ketiga. Tidak ada yang dipasang.</li>
        </ReadList>
        <p>
          Alamat IP-mu ikut terkirim bersama setiap permintaan ke internet, seperti di situs mana pun. Jariyah tidak
          menyimpannya. Firebase (layanan Google untuk login dan database) dan Vercel (tempat situs ini berjalan) memprosesnya
          untuk menjalankan dan mengamankan layanan mereka, sesuai kebijakan privasi masing-masing.
        </p>
        <p>
          Kalau ada gangguan, server menulis catatan galat teknis tanpa audio, email, atau isi permintaan.
        </p>
      </ReadSection>

      <ReadSection id="server" title="Yang disimpan di server">
        <p>
          Database (Firestore) berada di Jakarta, dan fungsi server Jariyah berjalan di Singapura. Data login (email, serta
          nama dan foto akun Google kalau kamu masuk dengan Google) dikelola Firebase Authentication di infrastruktur global
          Google. Hanya server Jariyah yang bisa mengubah database, dan dari browser kamu hanya bisa membaca datamu sendiri
          serta leaderboard.
        </p>
        <h3 className="pt-2 text-base font-bold">Semua pemain, termasuk tamu</h3>
        <ReadList>
          <li>Kode pemain acak dari Firebase Authentication. Tamu tidak punya nama atau email.</li>
          <li>Level yang sudah selesai, kapan pertama dan terakhir kali, serta berapa kali.</li>
          <li>Total bacaan dan streak: sekarang, terbaik, dan tanggal aktif menurut WIB.</li>
          <li>Level yang sedang dimainkan beserta jam mulainya, untuk memeriksa durasi yang wajar.</li>
          <li>Hasil level terakhir, supaya hasil yang terkirim dua kali tidak dihitung dua kali.</li>
          <li>Kapan data pemain dibuat dan terakhir diubah.</li>
        </ReadList>
        <h3 className="pt-2 text-base font-bold">Pemain terdaftar, ditambah</h3>
        <ReadList>
          <li>
            Email, yang dikelola Firebase Authentication bersama password-mu. Jariyah tidak pernah menyimpan atau melihat
            password-mu.
          </li>
          <li>
            Kalau masuk dengan Google, Firebase Authentication juga menyimpan nama dan foto akun Google yang dibagikan saat
            masuk. Jariyah hanya memakai emailnya, untuk ditampilkan di profilmu.
          </li>
          <li>Nickname, foto profil kalau kamu memasangnya (gambar kecil 256×256), dan kapan keduanya terakhir diganti.</li>
          <li>Pilihan tema dan pilihan sembunyi dari leaderboard.</li>
          <li>
            Pemesanan nickname, supaya satu nickname hanya dipakai satu pemain: nickname dalam huruf kecil, kode pemainmu,
            dan kapan dipesan.
          </li>
        </ReadList>
        <p>Email dan foto profil tidak ditampilkan ke pemain lain. Foto tidak pernah tampil di leaderboard.</p>
        <h3 className="pt-2 text-base font-bold">Leaderboard, bisa dibaca siapa saja</h3>
        <p>
          Nickname, streak sekarang dan terbaik, total bacaan, tanggal terakhir aktif, dan tanggal streak dimulai. Barisnya
          disimpan dengan kode pemain acakmu (uid) sebagai kunci. Hanya untuk pemain terdaftar yang punya nickname dan tidak
          menyalakan &ldquo;Sembunyikan aku dari leaderboard&rdquo; di profil.
        </p>
        <h3 className="pt-2 text-base font-bold">Saat progres tamu digabung</h3>
        <p>
          Kalau tamu masuk ke akun yang sudah ada, server membuat catatan penggabungan berisi kode pemain tamu itu, kapan
          dibuat, batas berlakunya (10 menit), dan tanda sudah dipakai atau belum. Setelah digabung, data tamu itu dihapus.
          Catatan penggabungan sendiri tetap tersimpan setelah dipakai atau kedaluwarsa, dan tidak ikut terhapus saat akun
          dihapus. Data tamu yang tidak pernah mendaftar juga tidak dihapus otomatis di versi ini.
        </p>
      </ReadSection>

      <ReadSection id="browser" title="Yang disimpan di browser ini">
        <ReadList>
          <li>
            <Code>jariyah:theme</Code>: pilihan tema.
          </li>
          <li>
            <Code>jariyah:sound</Code>: saklar Suara finis, nyala atau mati.
          </li>
          <li>Sesi login Firebase Authentication, supaya kamu tetap masuk, juga sebagai tamu.</li>
          <li>Model pengenal suara (sekitar 66 MB) di cache browser, supaya tidak diunduh ulang.</li>
          <li>Pesan sekali tampil setelah masuk atau hapus akun. Pesan ini hilang saat tab ditutup.</li>
        </ReadList>
        <p>
          Semuanya bisa dihapus lewat pengaturan data situs di browser. Sebagai tamu, menghapus data situs berarti progres
          tamumu tidak bisa dipulihkan.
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
          Profil (nickname dan foto), progres, streak, pemesanan nickname, baris leaderboard, dan akun login-mu dihapus
          permanen dan tidak bisa dibatalkan. Catatan penggabungan progres tamu, kalau pernah ada, tidak ikut terhapus. Setelah itu kamu bermain lagi sebagai tamu baru. Data di browser ini (tema dan suara) tetap ada sampai
          kamu menghapusnya lewat browser.
        </p>
        <p>Kalau hanya tidak ingin tampil di leaderboard, cukup nyalakan &ldquo;Sembunyikan aku dari leaderboard&rdquo; di profil.</p>
      </ReadSection>

      <p className="text-sm text-ink-muted">
        Cara kerja pengenal suara dan sumber dalil ada di halaman <TextLink href="/tentang">Tentang</TextLink>.
      </p>
    </ReadPageFrame>
  );
}
