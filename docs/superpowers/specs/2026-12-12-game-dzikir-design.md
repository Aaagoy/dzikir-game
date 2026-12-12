# Desain: Game Dzikir "Jariyah" (12 Desember 2026)

Dokumen induk. Rinciannya ada di:

| Dokumen | Isi |
|---|---|
| [docs/PRD.md](../../PRD.md) | Produk: siapa, kenapa, fitur, aturan main, kriteria selesai |
| [docs/ARCHITECTURE.md](../../ARCHITECTURE.md) | Stack, struktur kode, data Firestore, API, pengenal suara, keamanan |
| [docs/DESIGN-SYSTEM.md](../../DESIGN-SYSTEM.md) | Tema, warna, tipografi, komponen, gerak, aksesibilitas |
| [docs/SETUP.md](../../SETUP.md) | Langkah menyiapkan proyek dari nol sampai deploy |
| [docs/riset/2026-12-12-dalil-level-chathpt.md](../../riset/2026-12-12-dalil-level-chathpt.md) | Isi 20 level beserta dalil hasil cek ChatHPT |
| [AGENTS.md](../../../AGENTS.md) | Aturan kerja untuk agen AI apa pun yang melanjutkan proyek |

Kalau dokumen-dokumen ini bertentangan, urutan yang menang: dokumen ini, lalu PRD, lalu ARCHITECTURE, lalu DESIGN-SYSTEM.

## Maksud dan alasannya

Pemilik proyek ingin orang **lebih sering berdzikir dalam kehidupan sehari-hari**. Caranya: game web tempat pemain
membaca dzikir dengan suara, lalu karakter (pesawat) bergerak setiap kali satu bacaan dikenali. Setelah target
bacaan sebuah level tercapai, muncul **funfact** berisi faedah dzikir itu beserta dalilnya. Harapannya, setelah tahu
faedahnya, pemain mengamalkan dzikir itu di luar game juga. Sasarannya siapa saja, gratis.

## Tujuan

- Pemain bisa langsung mencoba **3 level tanpa daftar**. Progresnya otomatis pindah ke akun saat mendaftar.
- 20 level dzikir, semua dalilnya ada di arsip Majelis Tarjih Muhammadiyah (dicek lewat ChatHPT).
- Kebiasaan harian: **streak** hari berturut-turut, dan **leaderboard** yang diurutkan berdasarkan streak.
- Profil: ganti nickname, foto profil (masing-masing sekali seminggu), dan password.
- Tiga tema visual, ditambah mode Otomatis yang berganti siang dan malam mengikuti jam HP.

## Bukan tujuan (tidak dibuat di versi ini)

- Notifikasi atau pengingat harian (web push). Dicatat untuk versi berikutnya.
- Fitur berbayar, iklan, atau apa pun yang bersifat komersial. Lisensi model suara Tilawa (NPL-1.2) melarangnya.
- Penilaian tajwid atau makhraj. Game hanya mengenali apakah lafal yang benar diucapkan, bukan seberapa fasih.
- Aplikasi native. Cukup web yang responsif dan nyaman di HP.
- Mode tanpa mikrofon (misalnya tombol tap untuk menghitung). Inti game adalah membaca dengan suara.

## Anti-tujuan (gagal walaupun secara teknis jalan)

- **Suara pemain keluar dari perangkatnya**, atau tersimpan di mana pun. Ini syarat mutlak dari pemilik proyek.
  Transkrip dan skor pengenalan juga tidak disimpan.
- **Faedah atau dalil yang tidak bersumber.** Semua teks keagamaan harus berasal dari arsip Tarjih
  (lihat file riset). Agen AI dilarang mengarang hadits, nomor hadits, atau faedah.
- **Mendorong pamer dalam ibadah (riya').** Leaderboard hanya menampilkan nickname, dan pemain bisa
  menyembunyikan diri dari leaderboard.
- **Mendorong membaca terburu-buru.** Membaca cepat tidak memberi skor lebih, dan leaderboard tidak
  diurutkan berdasarkan kecepatan atau jumlah bacaan.

## Batasan

- Stack: Next.js (App Router, versi terbaru), TypeScript, Tailwind CSS 4, ESLint, Vitest, Firebase (Auth + Firestore,
  paket gratis Spark), hosting di Vercel (Hobby).
- **Tidak memakai Firebase Storage**, karena sejak akhir 2024 butuh paket Blaze (wajib kartu kredit).
- Pengenal suara: `@tilawa/core` + `onnxruntime-web` yang berjalan di browser (Web Worker), model Zipformer ±66 MB,
  lisensi NPL-1.2 non-komersial. Pola yang sama sudah pernah dipakai pemilik di projek "hijaiyah".
- Mikrofon butuh HTTPS (localhost dikecualikan).
- **Repo git dibuat sendiri oleh pemilik proyek.** Agen tidak boleh `git init` atau commit tanpa diminta.

## Pendekatan yang dipertimbangkan

### Di mana logika penting (streak, leaderboard, batas mingguan, pemindahan progres) berjalan

| Pendekatan | Untung | Rugi |
|---|---|---|
| A. Browser menulis langsung ke Firestore, dijaga Security Rules | Gratis, paling sederhana | Streak bergantung jam HP, jadi mudah dicurangi. Rules jadi rumit (nickname unik, zona WIB, cek durasi). |
| **B. Route Handler Next.js + firebase-admin (dipilih)** | Jam server (WIB) untuk streak, cek durasi wajar, nickname unik lewat transaksi, tetap gratis, satu repo | Kode sedikit lebih banyak, ada kunci service account yang harus dijaga |
| C. Cloud Functions | Sama dengan B | Wajib paket Blaze, tanpa kelebihan dibanding B |

Pemilik memilih **B**.

### Pengenal suara

| Pendekatan | Untung | Rugi |
|---|---|---|
| Web Speech API bawaan browser | Tanpa unduhan | Suara dikirim ke server Google/Apple, Firefox tidak mendukung, sulit menghitung pengulangan cepat |
| **Tilawa + onnxruntime-web di perangkat (dipilih)** | Suara tidak keluar dari HP, jalan di semua browser modern, sudah pernah dipakai pemilik | Unduhan model 66 MB, perlu menyetel ambang dengan rekaman asli, HP lama (tanpa WASM SIMD) tidak bisa |

Pemilik memilih **Tilawa**.

### Gambar game

SVG + CSS/Motion, bukan game engine (Phaser/Pixi). Geraknya sederhana (karakter maju di satu lintasan),
dan engine hanya menambah berat untuk HP. Ini keputusan Claude, bukan pemilik.

## Keputusan pemilik (wajib diikuti)

1. Stack di atas, Firebase sebagai database, ESLint wajib.
2. Suara tidak boleh disimpan ke database. Diperketat menjadi: suara tidak keluar dari perangkat sama sekali.
3. Game mengajak pemain kembali setiap hari (streak), bukan game sekali tamat.
4. Trial tanpa login. Pemilik bilang "2/3 level", Claude mengusulkan 3 dan pemilik tidak keberatan.
   Progres trial otomatis pindah ke akun baru.
5. Leaderboard diurutkan berdasarkan **streak harian**. Kalau seri, total bacaan yang menentukan.
6. Profil: ganti nickname, password, foto. **Nickname dan foto masing-masing hanya bisa diganti sekali seminggu.**
7. Isi level: **20 level** di file riset, semuanya dicek lewat ChatHPT Muhammadiyah. Dzikir yang tidak ditemukan
   di arsip Tarjih tidak dipakai.
8. Pengenal suara pakai ONNX (Tilawa) seperti projek hijaiyah.
9. Logika penting lewat **API Next.js** (pendekatan B).
10. **Tiga tema** (Langit Fajar, Malam Berbintang, Arcade Pixel) yang bisa dipilih, ditambah **Otomatis** (default)
    yang mengikuti jam HP.
11. Dokumen PRD, arsitektur, design system, dan setup harus ada supaya proyek tetap bisa dikerjakan walau model AI berganti.
12. Repo dibuat pemilik sendiri.
13. Kode hijaiyah sudah tidak ada, jadi pengenal suara dibangun dari dokumentasi Tilawa.
14. Rekaman uji pengenal suara diambil dari rekaman dzikir yang sudah ada di YouTube, disiapkan pemilik, dan hanya
    dipakai untuk evaluasi lokal.
15. Kalau akurasi di bawah target, targetnya diturunkan dan proyek tetap jalan (batas bawah di ARCHITECTURE §7.2).
16. Foto profil hanya tampil di profil. Leaderboard memakai avatar inisial.

## Keputusan Claude (usulan yang tidak dibantah, boleh diubah pemilik)

- Tamu memakai Firebase Anonymous Auth. Saat daftar, akun tamu di-*link* menjadi akun tetap (uid sama).
- Daftar pakai email + password, atau Google.
- Foto profil dikecilkan di browser lalu disimpan di Firestore (tanpa Firebase Storage).
- Hari dihitung menurut **WIB (Asia/Jakarta)** untuk semua pemain. Satu hari aktif = minimal satu level selesai.
- Isi level disimpan di repo (file TypeScript), bukan di Firestore, supaya ikut ter-review dan ter-versi bersama kode.
- Nickname unik (tidak membedakan huruf besar/kecil). Nickname pertama saat daftar tidak dihitung sebagai penggantian.
  Ganti password tidak dibatasi.
- Batas jam mode Otomatis tetap: 04.30–17.59 siang, 18.00–04.29 malam. Tidak memakai jadwal salat (tidak perlu izin lokasi).
- Karakter berupa benda (pesawat kertas, pesawat, pesawat pixel), bukan makhluk bernyawa.
- Kode, nama variabel, dan komentar dalam bahasa Inggris. Teks yang tampil ke pemain dalam bahasa Indonesia.
- Sumber teks lafal: Arab dzikir dari kutipan naskah Tarjih (file riset, bagian "Teks lafal"). Ayat Al-Qur'an (Lv 5, 7)
  dari Qur'an Kemenag. Basmalah sebelum surat tidak dihitung. Arti yang belum ada di naskah ditulis builder dengan
  tanda TODO, lalu dicek pemilik.
- Progres tamu digabung setiap kali tamu yang punya progres masuk ke akun yang sudah ada, bukan hanya saat penautan gagal.
  Streak disambung kalau rentang harinya bersambung (ARCHITECTURE §6.3).
- Fitur "Hapus akun" di profil (untuk UU PDP). Tidak ada batasan umur.
- Batas bawah akurasi yang masih boleh rilis: dikenali ≥ 75%, salah hitung ≤ 10%.
- Model suara tidak disajikan dari Vercel di produksi (batas bandwidth). Pakai URL release GitHub kalau CORS-nya
  mengizinkan, kalau tidak pakai salinan di Hugging Face (ARCHITECTURE §7.3). Tanpa kartu kredit.

## Diserahkan ke builder

- Ambang skor pengenalan dan cara memotong pengulangan (VAD), disetel dengan rekaman uji di `eval-audio/` yang
  disiapkan pemilik. Rekaman uji hanya disimpan lokal di mesin pengembang, tidak di repo dan tidak di server.
- Fonem Tilawa untuk tiap lafal.
- Teks funfact final, disusun dari kutipan di file riset, lalu dicek ulang di ChatHPT sebelum rilis.
- Daftar kata kasar untuk filter nickname.
- Ilustrasi dan aset SVG mengikuti DESIGN-SYSTEM.
