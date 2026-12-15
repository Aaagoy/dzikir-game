# Keputusan dan sisa catatan Rencana 3 (akun, profil, leaderboard, rilis)

Rencana: `docs/superpowers/plans/2026-12-14-rencana-3-akun-dan-rilis.md`. Dikerjakan 2026-12-14 s.d. 2026-12-15 di
branch `rencana-3-akun-dan-rilis`. Semua task sudah direview per task dan direview ulang di akhir untuk seluruh branch.
Hasil verifikasi terakhir di `072fa89`: lint bersih, 515 tes unit lulus, 59 tes emulator lulus, dan build berhasil
(47 halaman).

## Keputusan yang diambil tanpa bertanya

Kalau ada yang tidak sesuai keinginan pemilik, kolom "Kalau keliru" menunjukkan seberapa besar ongkos membaliknya.

| No | Keputusan | Alasan | Kalau keliru |
|---|---|---|---|
| R1 | Saklar suara finis dipasang di Task 8 (di /profil dan layar selesai), bukan di Task 6. | Rencana menaruhnya di Task 8. | Tidak ada. |
| R2 | Foto profil tidak tampil di HUD. | Rencana menandainya opsional, jadi tidak dibuat dulu (YAGNI). | Tambahan kecil nanti. |
| R3 | Suara finis dibuat langsung dengan Web Audio, tanpa file audio. | PRD minta suara finis, dan sebelumnya tertunda karena belum ada aset. | Satu modul kecil. |
| R4 | Kode galat baru: REAUTH_REQUIRED (401), NOT_REGISTERED (403). COOLDOWN memakai 429. | ARCHITECTURE belum punya kode dan status untuk kasus ini. | Hanya angka status. |
| R5 | Foto profil boleh JPEG selain WebP: tanda tangan file dicek, batasnya tetap 80 KB. | Canvas di Safari tidak bisa membuat WebP. | Satu jenis file tambahan. |
| R6 | Hook tema akun dipecah dua: simpan (dengan jeda, tanpa Firestore) dan terapkan (di halaman yang sudah memuat data pemain). | Beranda tetap tanpa Firestore, dan tema akun tetap menang setelah login. | Satu hook per halaman. |
| R7 | Leaderboard tetap 50 teratas plus peringkat "Posisi kamu" yang mendekati. Ditambah catatan saat ada urutan yang belum diperbarui. | Selisihnya hanya kurang dari satu jam sehari sebelum cron. Peringkat persis butuh pembacaan di luar kuota Spark. | Peringkat sedikit membingungkan, kurang dari satu jam sehari. |
| R8 | Di navigasi, tamu hanya melihat "Daftar" (Masuk/Daftar tidak muat di lebar 360 px), dan ada item tambahan "Peta". | Halaman /daftar menautkan ke Masuk, dan kartu tamu di leaderboard menawarkan keduanya. | Ubah label. |
| R9 | `vercel.json` memakai region `sin1` (Singapura). | Server dekat dengan Firestore di Jakarta, dan /privasi bisa menyebut lokasinya dengan jujur. | Satu baris konfigurasi. |
| R10 | `updatedAt` dihapus dari dokumen leaderboard publik, bukan diungkapkan di /privasi. | Field itu tidak dibaca di mana pun, sementara jam persis seseorang berdzikir termasuk data sensitif. | Tambahkan lagi kalau suatu fitur butuh. |

Keputusan lain:

- Proyek Firebase asli `dzikir-game` sudah disiapkan pada 2026-12-15.
  - Database Firestore di `asia-southeast2`.
  - Rules dan 3 index sudah di-deploy.
  - Web app `jariyah-web`.
  - Login Anonymous, Email/Password, dan Google aktif.
  - Email enumeration protection aktif.
- Uji cepat ke database asli lulus, dan akun uji sudah dihapus.

## Sisa catatan kecil (sengaja dibiarkan)

- **Filter nickname**
  - Kata kasar yang dieja berspasi ("f u c k") tidak terblokir. Ini harga dari filter dua tingkat yang melindungi nama wajar seperti "Mashitah".
- **Gabung progres tamu**
  - Tiket gabung progres tidak pernah dibersihkan. Datanya kecil dan sudah disebut di /privasi. Kalau nanti diberi TTL, perbarui /privasi.
  - `merge-ticket` yang dipanggil dengan token terdaftar dijawab INVALID_REQUEST. Hal ini sudah tercatat di ARCHITECTURE §6.3.
  - Celah waktu sangat kecil: tamu yang menautkan akun tepat saat proses gabung berjalan bisa kehilangan login Auth tamunya.
  - Belum ada tes gabung ganda yang berjalan bersamaan. Kodenya sudah membaca ulang tiket di dalam transaksi.
- **Cron**
  - Cron membaca sekitar tiga dokumen untuk tiap streak yang direset. Masih jauh di dalam kuota Spark.
- **Tema akun**
  - Penyimpanan tema yang tertunda (jeda 500 ms) tidak terikat ke uid. Paling buruk, tema tersimpan ke dokumen tamu baru.
  - Sign-out dari tab lain saat tidak ada halaman yang memasang hook tema belum ditangani. Akibatnya tema lokal lama bertahan sampai pilihan berikutnya.
- **Tampilan kecil**
  - Kartu "Lengkapi profil" bisa berkedip sebentar setelah /daftar ke /main.
  - Ada re-render tambahan dari event metadata Firestore.
- **Leaderboard**
  - Cache leaderboard 60 detik belum dibuang setelah daftar, gabung, atau hapus akun. Perbaikannya satu baris per alur.
- **Foto profil**
  - Foto transparan mendapat latar putih di jalur JPEG.
  - File foto dibaca dua kali saat dikompres.
- **/privasi**
  - Belum ada alamat kontak. Ini keputusan pemilik, dan disarankan sebelum rilis publik karena UU PDP.
- **Belum dicek di HP asli** (sudah ada di `daftar-cek-rilis.md`):
  - Google sign-in untuk email yang sudah punya akun password.
  - Fallback JPEG di Safari.
  - Orientasi EXIF foto.
  - Suara finis di iPhone (speaker, bukan earpiece).
  - Pengenal suara tetap menghitung saat suara aktif.
- **Uji pertama setelah deploy:** di database asli, coba "tamu main Lv 1 lalu daftar email" dan "daftar dengan Google". Pengecekan
  provider di server setelah link akun sejauh ini baru teruji di emulator.
