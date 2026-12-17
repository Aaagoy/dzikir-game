# PRD: Game Dzikir

Nama kerja: **Jariyah** (sesuai nama folder; nama final belum ditentukan pemilik).
Dokumen induk: [docs/superpowers/specs/2026-12-12-game-dzikir-design.md](superpowers/specs/2026-12-12-game-dzikir-design.md).

## 1. Ringkasan

Game web gratis. Pemain membaca dzikir dengan suara, dan setiap bacaan yang dikenali membuat pesawat maju menuju
garis finis. Saat target bacaan level tercapai, muncul funfact tentang faedah dzikir itu beserta dalilnya
dari arsip Majelis Tarjih Muhammadiyah. Pengenalan suara terjadi sepenuhnya di HP pemain, dan suaranya tidak
pernah dikirim ke mana pun.

## 2. Masalah dan tujuan

Banyak orang hafal lafal dzikir tapi jarang mengamalkannya, salah satunya karena tidak tahu faedahnya. Game ini
membuat dzikir terasa seperti permainan, lalu memberi tahu faedahnya tepat setelah selesai, saat pemain sedang
penasaran.

**Ukuran keberhasilan** (dipantau tanpa mengumpulkan data suara):
- Persentase tamu yang menyelesaikan 3 level trial, lalu mendaftar.
- Jumlah pemain dengan streak 7 hari atau lebih.
- Rata-rata hari aktif per pemain per minggu.

## 3. Pengguna

Siapa saja, semua umur, mayoritas memakai HP. Tidak perlu bisa membaca huruf Arab, karena lafal juga ditampilkan
dalam huruf latin beserta artinya.

| Jenis | Bisa apa |
|---|---|
| **Tamu** (belum daftar, otomatis login anonim) | Main level 1–3, ganti tema, punya streak. Tidak muncul di leaderboard. Tidak punya profil. |
| **Pemain terdaftar** | Semua level, profil, muncul di leaderboard (kecuali menyembunyikan diri) |

## 4. Fitur

### 4.1 Main level (inti game)

1. Pemain membuka peta level. Level terbuka berurutan: level N terbuka setelah level N−1 selesai. Di atas peta ada
   kartu ke level berikutnya ("Mulai dari sini" sebelum finis pertama, lalu "Lanjut main"); tamu yang sudah
   menyelesaikan Lv 1–3 mendapat ajakan daftar di tempat itu. Level setelah masa coba tampil untuk tamu sebagai judul
   saja, dengan satu tombol "Daftar, buka N level" per bab.
2. Di layar level tampil lafal Arab (besar), latin, arti, target bacaan, dan karakter di ujung kiri lintasan. Di atas
   tombol Mulai ada petunjuk "Tekan Mulai, lalu baca dzikir di atas dengan suara, N kali" (atau "bagian demi bagian"
   untuk bacaan panjang). Selama situs belum memegang izin mikrofon, ditambah catatan bahwa browser akan meminta izin
   mikrofon dan suara diolah di perangkat, tidak dikirim ke mana pun.
3. Pemain menekan **Mulai**. Browser meminta izin mikrofon (sekali saja). Kalau izin ditolak, layar menjelaskan
   langkahnya per perangkat (satu baris per langkah) dan tombolnya menjadi "Muat ulang". Kalau model suara belum ada di cache,
   level langsung dimulai dan model dimuat dulu. Selama itu tampil catatan "Mohon bersabar" (pertama kali main butuh
   waktu agak lama, berikutnya lebih cepat) dengan garis progres. Ukuran unduhan tidak ditampilkan dan tidak ada
   dialog konfirmasi (keputusan pemilik, 15 Desember 2026).
4. Setiap bacaan yang dikenali menambah hitungan, dan karakter maju satu langkah. Umpan baliknya visual dan getar
   singkat (kalau HP mendukung). **Tidak ada efek suara selama mic menyala**, supaya tidak ikut terdengar oleh pengenal suara.
   Efek suara hanya diputar saat finis, setelah mic mati, dan bisa dimatikan. Suaranya dua nada lembut (sekitar 600 ms)
   yang dibuat langsung oleh browser dengan Web Audio, tanpa file audio. Saklar "Suara finis" ada di layar selesai dan
   di profil, tersimpan di browser saja (default nyala).
5. Level yang terdiri dari beberapa bagian (misalnya Lv 3: Allahu akbar 33x lalu tahlil 1x) menampilkan bagian
   yang sedang aktif, dan bagian berikutnya baru terbuka setelah bagian sekarang selesai.
6. Level bacaan panjang yang dibaca sekali (Ayat Kursi, al-Mu'awwidzat, sayyidul istighfar, dan doa) dipecah per
   ayat atau per penggalan. Karakter maju setiap satu penggalan dikenali, dan penggalan yang sedang dibaca disorot.
7. Pemain bisa **jeda** (mic mati) dan **keluar** kapan saja. Progres level yang belum selesai tidak disimpan.
8. Setelah target tercapai: animasi sampai finis, lalu **kartu funfact** (lihat 4.2), lalu tombol
   "Level berikutnya" dan "Ulangi".
9. Level yang sudah selesai boleh diulang kapan saja. Mengulang level juga menghitung hari aktif untuk streak.

### 4.2 Funfact

- Isi: faedah dzikir sesuai redaksi naskah Tarjih, rujukan (misalnya "HR Muslim 597; Kitab Zikir Doa"), dan untuk
  level bertanda `*` kalimat jujur bahwa bilangannya hanya target game.
- Sumber teks: hanya [file riset](riset/2026-12-12-dalil-level-chathpt.md). Tidak boleh mengarang.
- Funfact yang sudah pernah dibuka bisa dibaca lagi dari peta level (ikon buku di level yang sudah selesai).

### 4.3 Trial tanpa login

- Pengunjung pertama otomatis login sebagai tamu (Firebase Anonymous Auth) tanpa melihat apa pun soal login.
- Tamu bisa main **level 1–3**. Level 4 ke atas menampilkan gembok dengan ajakan "Daftar untuk lanjut. Progres kamu ikut tersimpan."
- Setelah level 3 selesai, kartu funfact diikuti ajakan mendaftar (bisa dilewati).
- **Batas 3 level dijaga server**, bukan hanya tampilan.
- Saat tamu mendaftar, akun tamu diubah menjadi akun tetap dengan uid yang sama, sehingga semua progres, streak,
  dan tema ikut pindah tanpa disalin.
- Kalau tamu yang sudah punya progres masuk ke akun yang sudah ada (lewat "Masuk dengan Google", email yang ternyata
  sudah terdaftar, atau halaman Masuk biasa), progres tamu **digabung** ke akun itu: level selesai digabung, total
  bacaan dijumlah, dan streak disambung kalau harinya bersambung. Contoh: streak akun 30 hari, terakhir main kemarin,
  lalu hari ini main sebagai tamu di HP baru → setelah masuk, streak menjadi 31. Rincian aturannya di ARCHITECTURE §6.3.
- Data tamu yang tidak pernah mendaftar dibiarkan dan tidak dibersihkan otomatis di versi ini.

### 4.4 Akun

- Daftar: email + password (minimal 8 karakter), atau Google. Saat daftar, pemain wajib mengisi nickname (juga untuk
  Google). Ketersediaan nickname dicek sambil mengetik, hanya sebagai informasi; server yang memutuskan.
- Kalau nickname ternyata ditolak setelah akun dibuat, akun tetap terdaftar dan progres tetap ikut. Pemain diminta
  memilih nickname lain di tempat, atau nanti lewat kartu "Lengkapi profil" di peta level.
- Masuk, keluar, dan lupa password (email reset dari Firebase). Setelah masuk, pemain kembali ke peta level. Kalau
  progres tamu digabung, peta menampilkan "Progres tamu digabung ke akunmu" sekali.
- Halaman lupa password selalu menjawab dengan pesan yang sama, terdaftar atau tidak, supaya tidak membocorkan email
  mana yang punya akun.
- Ajakan daftar di level terkunci juga punya tautan "Sudah punya akun? Masuk".
- Saat keluar, pemain kembali menjadi tamu baru yang bersih.

### 4.5 Streak harian

- Satu **hari aktif** = minimal satu level selesai (termasuk mengulang) pada tanggal itu menurut **WIB**.
- Kalau terakhir aktif kemarin, streak +1. Kalau hari ini, streak tetap. Kalau lebih lama dari kemarin, streak kembali ke 1.
- Tanggal dihitung dari **jam server**, bukan jam HP.
- Ditampilkan sebagai 🔥 N hari di HUD dan profil, beserta "streak terbaik". Di HUD, lencana streak baru muncul setelah
  level pertama selesai (sebelum itu angka 0 terasa seperti teguran); streak yang putus tetap tampil sebagai 0.
- Kalau pemain belum main hari ini dan streak-nya terancam putus, peta level menampilkan pesan lembut
  ("Main satu level hari ini supaya streak 12 hari kamu tidak putus").

### 4.6 Leaderboard

- Urutan: streak saat ini (turun), lalu total bacaan sepanjang waktu (turun), lalu siapa yang lebih dulu mencapai streak itu.
- Tampil: peringkat, avatar inisial (huruf pertama nickname di atas warna tema), nickname, dan streak. Total bacaan
  hanya tampil kecil sebagai penentu kalau seri. **Foto profil tidak tampil di leaderboard** (keputusan pemilik:
  foto hanya di profil, jadi tidak perlu moderasi).
- Hanya pemain terdaftar yang tidak menyembunyikan diri. Tamu tidak tampil.
- Menampilkan 50 teratas, ditambah baris "posisi kamu" untuk pemain yang sedang login (kalau tidak masuk 50 besar).
- Streak yang sudah putus tidak boleh tetap tampil di atas. Lihat ARCHITECTURE §6.5.
- Tamu melihat ajakan "Daftar supaya bisa masuk leaderboard". Pemain yang menyembunyikan diri atau belum punya
  nickname melihat catatan netral tentang alasannya, beserta tautan ke profil atau ke "Pilih nickname".
- Hasil baca leaderboard disimpan di memori 60 detik supaya hemat kuota baca Spark.
- Navigasi ringkas (Peta, Leaderboard, Profil atau Daftar untuk tamu, Tentang) ada di peta, leaderboard, profil, dan
  Tentang.

### 4.7 Profil

| Aksi | Aturan |
|---|---|
| Ganti nickname | 3–20 karakter (huruf, angka, spasi, `_`), unik tanpa membedakan huruf besar/kecil, lolos filter kata kasar. **Sekali per 7 hari.** Nickname pertama saat daftar tidak dihitung. |
| Ganti foto | JPG/PNG/WebP, dikecilkan di browser menjadi 256×256 WebP (JPEG di browser yang tidak bisa membuat WebP, misalnya Safari), paling besar 80 KB. Pratinjau dulu, baru dipasang setelah dikonfirmasi. **Sekali per 7 hari**, dihitung terpisah dari nickname. Menghapus foto (kembali ke avatar default) juga dihitung sebagai penggantian. |
| Ganti password | Hanya untuk akun email. Wajib memasukkan password lama dulu. Tidak dibatasi. |
| Sembunyikan dari leaderboard | Saklar, bisa diubah kapan saja |
| Tema | Lihat 4.8 |
| Suara finis | Saklar, sama dengan di layar selesai. Tersimpan di browser saja (lihat 4.1) |
| Hapus akun | Wajib mengetik "HAPUS" dan masuk ulang dulu. Semua data (profil, progres, nickname, leaderboard) dihapus permanen. Diperlukan untuk memenuhi UU PDP. |

Foto profil hanya tampil di halaman profil milik pemain sendiri, tidak di leaderboard.

Halaman `/profil` hanya untuk pemain terdaftar; tamu yang membukanya diarahkan ke `/daftar`. Keluar dan hapus akun
membawa pemain ke beranda sebagai tamu baru; setelah hapus akun, beranda menampilkan "Akunmu sudah dihapus." sekali.
Tidak ada batasan umur.

Kalau masih dalam masa tunggu, tombolnya mati dan muncul keterangan "Bisa diganti lagi pada Senin, 21 Des 2026".

### 4.8 Tema

- Pilihan: **Otomatis** (default), Langit Fajar, Malam Berbintang, Arcade Pixel. Rincian visualnya di DESIGN-SYSTEM.
- Otomatis mengikuti jam HP: 04.30–17.59 Langit Fajar, 18.00–04.29 Malam Berbintang. Pergantiannya dicek setiap menit
  dan berganti dengan transisi halus.
- Arcade Pixel punya varian siang dan malam yang juga mengikuti jam HP.
- Pilihan tema disimpan di browser. Untuk pemain terdaftar juga disimpan di akun, jadi ikut terbawa saat pindah HP.

### 4.9 Halaman lain

- **Beranda**: bilah atas dengan tombol **Masuk** dan **Daftar** (pemain terdaftar melihat **Profil**), penjelasan
  singkat dalam dua paragraf, tombol "Main sekarang" (langsung jadi tamu) dengan satu kalimat di bawahnya (gratis, tanpa
  iklan, Lv 1–3 tanpa daftar, daftar untuk membuka semua level dan tampil di leaderboard), pratinjau layar main, janji
  privasi ("Suaramu tidak pernah keluar dari perangkatmu"), dan pilihan tema. "Main sekarang" langsung membuka Lv 1 pada
  kunjungan pertama; setelah browser itu pernah menyelesaikan level (atau peta menampilkan progres), tombolnya membuka
  peta level. Kaki halaman menautkan Tentang dan Privasi.
- **Tentang** (`/tentang`): cara bermain, daftar 20 level per bab beserta rujukannya (judul dan rujukan dari
  `levels.ts`), penjelasan ChatHPT dan Majelis Tarjih sebagai sumber, cara kerja pengenalan suara di perangkat, lisensi
  model Tilawa (NPL-1.2), dan batas pemeriksaan kecurangan (ARCHITECTURE §9). Punya navigasi ringkas.
- **Privasi** (`/privasi`): data apa yang disimpan di server (lihat ARCHITECTURE §5), apa yang tidak (suara, transkrip,
  skor, lokasi; IP tidak disimpan; tanpa analitik), apa yang disimpan di browser (tema, suara finis, sesi login, model), dan cara
  menghapus akun. Ditulis seperti kebijakan privasi aplikasi pada umumnya: tidak menyebut nama teknologi, penyedia
  layanan, atau kunci penyimpanan (keputusan pemilik, 15 Desember 2026). Lokasi data cukup "Indonesia dan Singapura".

## 5. Isi level

20 level, sumber dan tabel lengkapnya di [docs/riset/2026-12-12-dalil-level-chathpt.md](riset/2026-12-12-dalil-level-chathpt.md).
Ringkasnya: Bab 1 Setelah salat (Lv 1–7; Lv 1–3 adalah trial), Bab 2 Pagi & petang (Lv 8–12), Bab 3 Harian (Lv 13–17),
Bab 4 Seratus kali sehari (Lv 18–20).

## 6. Kebutuhan non-fungsional

- **Privasi:** audio hanya ada di memori browser selama level berjalan. Tidak ada upload, tidak ada penyimpanan, tidak ada log transkrip.
- **Perangkat:** nyaman di HP layar 360 px ke atas. Butuh browser dengan WASM SIMD (Chrome/Edge/Firefox modern, Safari iOS 16.4+).
  Perangkat yang tidak mendukung mendapat pesan jelas, bukan layar error.
- **Kinerja:** halaman pertama tampil cepat tanpa menunggu model. Model hanya diunduh saat pertama kali menekan Mulai, lalu di-cache.
- **Aksesibilitas:** kontras WCAG AA, menghormati "kurangi gerakan", hitungan diumumkan ke pembaca layar.
- **Bahasa:** antarmuka bahasa Indonesia.
- **Biaya:** tetap di paket gratis Firebase Spark dan Vercel Hobby.

## 7. Kriteria selesai (versi pertama)

- [ ] Tamu bisa memainkan level 1–3 dari awal sampai funfact, dengan suara asli, di Chrome Android dan Safari iOS.
- [ ] Level 4 ditolak server untuk tamu.
- [ ] Mendaftar (email dan Google) mempertahankan progres trial. Kasus akun Google yang sudah ada menggabungkan progres.
- [ ] Ke-20 level bisa dimainkan, termasuk level multi-bagian dan bacaan panjang per penggalan.
- [ ] Streak dihitung dengan WIB dari jam server dan tidak berubah saat jam HP diganti.
- [ ] Leaderboard sesuai urutan, menyembunyikan tamu dan pemain yang memilih sembunyi, dan tidak menampilkan streak yang sudah putus.
- [ ] Batas 7 hari untuk nickname dan foto dijaga server.
- [ ] Empat pilihan tema bekerja. Otomatis berganti sesuai jam HP.
- [ ] Tidak ada request jaringan yang membawa audio (dicek lewat tab Network).
- [ ] `npm run lint` dan `npm test` lulus.
