# Daftar cek rilis untuk pemilik

Langkah yang hanya bisa dikerjakan pemilik, dalam urutan yang bisa diikuti dari atas ke bawah. Rincian tiap langkah ada
di [SETUP](../SETUP.md) §3–§7. Centang yang sudah selesai. Status per 15 Desember 2026.

Agen AI tidak boleh mengerjakan langkah di sini: semuanya menyentuh proyek Firebase asli, Vercel, atau akun pemilik.

## 1. Firebase (SETUP §3)

- [x] Proyek Firebase asli `dzikir-game` dibuat (paket Spark, tanpa Google Analytics). `.firebaserc` menunjuk ke proyek ini.
- [x] Firestore `(default)` dibuat di **`asia-southeast2` (Jakarta)**, mode production.
- [x] Web app `jariyah-web` didaftarkan.
- [x] Provider login aktif: **Anonymous**, **Email/Password**, dan **Google**.
- [x] *Email enumeration protection* aktif (Authentication → Settings).
- [x] Rules dan ketiga index di-deploy: `firebase deploy --only firestore:rules,firestore:indexes`.
- [x] `.env.local` diisi di mesin lokal (tidak di-commit).
- [ ] Setiap kali `firestore.indexes.json` berubah, deploy ulang index dengan perintah yang sama. Emulator tidak memeriksa
      index, jadi query yang butuh index baru hanya gagal di proyek asli.

## 2. Model suara (SETUP §5, ARCHITECTURE §7.3)

- [ ] Buat repo model publik di Hugging Face, unggah `zipformer_a0w_ep1_a05.int8.onnx` beserta file lisensi NPL-1.2 dan
      atribusi Tilawa.
- [ ] Pastikan URL file-nya bisa di-`fetch` dari browser (header CORS), lalu catat URL-nya untuk `NEXT_PUBLIC_MODEL_URL`.

## 3. Vercel (SETUP §4, §7)

- [ ] Import repo `Aaagoy/dzikir-game` di Vercel.
- [ ] Isi env untuk **Production** (dan Preview kalau dipakai): empat `NEXT_PUBLIC_FIREBASE_*`, tiga `FIREBASE_ADMIN_*`
      (kunci admin, rahasia), `CRON_SECRET` (string acak panjang), dan `NEXT_PUBLIC_MODEL_URL` dari langkah 2.
      Jangan isi `NEXT_PUBLIC_USE_FIREBASE_EMULATORS`, `FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`, atau
      `GCLOUD_PROJECT`.
  - Preview yang diisi env memakai kunci admin yang sama, jadi membaca dan menulis ke Firestore asli yang sama dengan
    produksi. Data uji dari preview ikut masuk ke data pemain sungguhan dan leaderboard.
- [ ] Deploy (`vercel.json` menjalankan Route Handler di `sin1`, Singapura), lalu tambahkan host produksi yang
      **persis** ke Firebase *Authentication → Settings → Authorized domains*, misalnya `dzikir-game.vercel.app` (nama
      pastinya ada di Vercel → project → Domains), ditambah domain sendiri kalau ada. Tanpa ini, login Google gagal di
      situs asli.
  - Daftar ini tidak menerima wildcard: `*.vercel.app` tidak berlaku.
  - **Jangan pernah menambahkan `vercel.app` saja.** Itu mengizinkan situs siapa pun di Vercel memakai login proyek ini.
  - URL preview Vercel yang acak tidak ada di daftar, jadi login Google gagal di sana. Jalankan uji HP yang memakai
    Google (langkah 4) di host produksi, atau di alias preview tetap yang sudah ditambahkan ke daftar.
- [ ] Pastikan cron jalan: setelah 00.05 WIB, Vercel → project → Cron Jobs menampilkan panggilan
      `/api/cron/reset-streaks` dengan status 200 (401 berarti `CRON_SECRET` kosong atau beda).

## 4. Uji di HP asli lewat HTTPS (PRD §7)

Pakai host produksi Vercel (HTTPS), karena mikrofon tidak jalan lewat HTTP biasa, dan login Google hanya jalan di host
yang ada di Authorized domains.

- [ ] Rekam audio uji sendiri ke `eval-audio/` (jangan diunduh dari YouTube atau situs lain), lalu jalankan
      `npm run eval:speech` dan setel ambang sampai lulus batas di ARCHITECTURE §7.2.
- [ ] Jalankan seluruh daftar PRD §7 di **Chrome Android** dan **Safari iPhone**: trial Lv 1–3 sampai funfact, Lv 4
      ditolak untuk tamu, daftar email dan Google dengan progres ikut, streak tidak berubah saat jam HP diganti,
      leaderboard, jeda 7 hari, empat tema, dan tab Network tanpa request yang membawa audio.
- [ ] Suara finis, di kedua HP:
  - [ ] Terdengar setelah level selesai (mic sudah mati), dan diam kalau saklarnya dimatikan.
  - [ ] Di iPhone, keluar dari **speaker utama, bukan speaker telepon (earpiece)**, dengan volume dan nada yang wajar
        (dua nada lembut naik, tidak pecah dan tidak terlalu pelan).
  - [ ] Dengan saklar menyala, pengenal suara tetap menghitung normal di level berikutnya dan saat "Ulangi".
- [ ] Cek manual yang masih tertunda:
  - [ ] Masuk dengan Google saat email itu sudah punya akun password (penautan akun).
  - [ ] Foto profil di Safari jatuh ke JPEG dan tetap terpasang.
  - [ ] Foto dari kamera HP tampil dengan arah yang benar (orientasi EXIF).

## 5. Isi keagamaan

- [ ] Cek ulang teks faedah dan arti di ChatHPT (https://hpt.muhammadiyah.or.id), terutama baris bertanda
      `TODO cek ChatHPT` di `src/content/levels.ts`. Ikuti redaksi naskah Tarjih persis.
