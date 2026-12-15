# Setup

Langkah menyiapkan proyek dari nol sampai deploy. Bagian yang hanya bisa dilakukan pemilik (membuat akun, kunci
rahasia, dan repo) ditandai **[pemilik]**. Urutan langkah pemilik sampai rilis, beserta statusnya, ada di
[docs/catatan/daftar-cek-rilis.md](catatan/daftar-cek-rilis.md).

## 0. Prasyarat

- Node.js LTS terbaru (minimal 22) dan npm.
- Java 21 atau lebih baru, untuk Firebase Emulator.
- Firebase CLI: `npm i -g firebase-tools`, lalu `firebase login` **[pemilik]**.
- Akun Google untuk Firebase, dan akun Vercel **[pemilik]**.
- Browser untuk uji mic: Chrome/Edge terbaru. Untuk uji iPhone dibutuhkan HTTPS (pakai deploy preview Vercel).

## 1. Repo

**[pemilik]** Buat repo git sendiri. Agen AI tidak boleh `git init` atau commit tanpa diminta.

`.gitignore` minimal harus memuat:

```
node_modules/
.next/
.env*
!.env.example
public/models/
public/ort/
eval-audio/
.superpowers/
firebase-debug.log
firestore-debug.log
*.local
```

## 2. Membuat proyek Next.js

Proyek dibuat di folder ini (`projek-jariyah`), yang sudah berisi `docs/`:

```
npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm
```

Kalau `create-next-app` menolak karena folder tidak kosong, buat dulu di folder sementara, lalu pindahkan isinya ke sini
tanpa menimpa `docs/`, `AGENTS.md`, dan `CLAUDE.md`.

Dependensi:

```
npm i firebase @tilawa/core@0.4.0 onnxruntime-web motion zod wasm-feature-detect server-only
npm i firebase-admin
npm i -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @firebase/rules-unit-testing onnxruntime-node
```

Script di `package.json`:

| Script | Isi |
|---|---|
| `dev` | `next dev` |
| `predev` / `prebuild` | `node scripts/download-model.mjs` |
| `postinstall` | `node scripts/copy-ort.mjs` |
| `build` / `start` | `next build` / `next start` |
| `lint` | `eslint .` |
| `test` | `vitest run` (unit) |
| `test:emu` | `firebase emulators:exec --only auth,firestore "vitest run --project emulator"` |
| `emulators` | `firebase emulators:start --only auth,firestore` |

## 3. Firebase **[pemilik]**

Status 15 Desember 2026: langkah 1–7 sudah dikerjakan untuk proyek `dzikir-game` (web app `jariyah-web`, Firestore
`asia-southeast2`), dan rules serta index sudah di-deploy (§6). Yang tersisa ada di daftar cek rilis.

1. Buka https://console.firebase.google.com, lalu buat proyek baru (Google Analytics tidak perlu). Paket tetap **Spark**.
2. **Authentication → Sign-in method**: aktifkan **Anonymous**, **Email/Password**, dan **Google**.
3. **Authentication → Settings**: aktifkan *Email enumeration protection*. Domain Vercel ditambahkan ke
   *Authorized domains* nanti setelah deploy (langkah 7).
4. **Firestore Database → Create database**: mode *production*, lokasi **`asia-southeast2` (Jakarta)**.
   Lokasi tidak bisa diganti setelah dibuat.
5. **Project settings → General → Your apps → Web app**: daftarkan web app, lalu salin konfigurasinya ke `.env.local` (langkah 4).
6. **Project settings → Service accounts → Generate new private key**: unduh JSON-nya. File ini **rahasia**.
   Jangan masukkan ke repo dan jangan kirim ke agen AI. Salin isinya ke env sendiri.
7. Di folder proyek: `firebase use --add` lalu pilih proyek tadi (membuat `.firebaserc`).

Tidak perlu mengaktifkan Firebase Storage, Functions, atau Hosting.

## 4. Variabel lingkungan

Buat `.env.example` di repo (tanpa nilai), lalu `.env.local` (dengan nilai, tidak di-commit):

```
# Firebase klien (aman dipublikasikan)
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=

# Firebase admin (RAHASIA, server saja)
FIREBASE_ADMIN_PROJECT_ID=
FIREBASE_ADMIN_CLIENT_EMAIL=
FIREBASE_ADMIN_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"

# Vercel Cron (RAHASIA, string acak panjang)
CRON_SECRET=

# Lokasi model. Wajib di Production (Vercel); kosong hanya untuk lokal, model dari /models (ARCHITECTURE §7.3)
NEXT_PUBLIC_MODEL_URL=

# Pengembangan lokal dengan emulator
NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true
```

`FIREBASE_ADMIN_PRIVATE_KEY` disimpan dengan `\n` literal, lalu diubah kembali menjadi baris baru di `admin.ts`.

Kalau `.env.local` berisi kredensial proyek asli, jangan isi `NEXT_PUBLIC_USE_FIREBASE_EMULATORS` di file itu. Untuk
bermain dengan emulator, set keempat variabel emulator di terminal saja (§6), supaya server lokal tidak pernah menulis
ke proyek asli tanpa sengaja.

Di Vercel, env yang wajib untuk **Production**: empat `NEXT_PUBLIC_FIREBASE_*`, tiga `FIREBASE_ADMIN_*`, `CRON_SECRET`,
dan `NEXT_PUBLIC_MODEL_URL` (§5). Variabel emulator tidak pernah diisi di Vercel.

## 5. Model suara dan onnxruntime

- `npm install` otomatis menjalankan `copy-ort.mjs`, yang menyalin file WASM ke `public/ort/`.
- `npm run dev` / `npm run build` otomatis menjalankan `download-model.mjs`, yang mengunduh
  `zipformer_a0w_ep1_a05.int8.onnx` (±66 MB) dari release Tilawa `zipformer-a0w-ep1-a0.5` ke `public/models/`.
  Kalau file sudah ada, langkah ini dilewati. Langkah ini juga dilewati kalau `NEXT_PUBLIC_MODEL_URL` terisi atau
  `VERCEL` terdefinisi (build di Vercel), supaya model tidak ikut disajikan dari Vercel.
- Lisensi model **NPL-1.2 (non-komersial)**: situs harus tetap gratis, tanpa iklan dan fitur berbayar. Tulis keterangan
  lisensinya di halaman Tentang.
- Sumber: paket npm `@tilawa/core` **versi 0.4.0, dikunci persis** (https://github.com/yazinsai/tilawa; versi 1.x/2.x
  memakai model lain dan tidak bisa membaca model a0w), dan model dari
  https://github.com/yazinsai/tilawa/releases/download/zipformer-a0w-ep1-a0.5/zipformer_a0w_ep1_a05.int8.onnx
- **Produksi tidak menyajikan model dari Vercel** (batas bandwidth). Pilih sumber model sesuai ARCHITECTURE §7.3,
  lalu isi `NEXT_PUBLIC_MODEL_URL`. Kalau memilih Hugging Face: **[pemilik]** buat akun gratis di https://huggingface.co,
  buat repo model publik, lalu unggah file model beserta file lisensi NPL-1.2 dan atribusi Tilawa.

## 6. Firestore Rules, index, dan emulator

File di repo:
- `firestore.rules`: lihat ARCHITECTURE §5.4.
- `firestore.indexes.json`: index leaderboard dan cron reset streak (ARCHITECTURE §5.3).
- `firebase.json`: konfigurasi emulator (auth: 9099, firestore: 8085, UI: 4000) dan path rules/index.

Prasyarat emulator: **Java 21** harus ada di `PATH` (`java -version` menampilkan 21; di Windows set `JAVA_HOME` ke
folder Microsoft OpenJDK 21 kalau `PATH` masih menunjuk Java lama). Emulator memakai project id `demo-jariyah`
(awalan `demo-` berarti tanpa kredensial asli). Port: auth 9099, firestore 8085, UI 4000 (8085 dipilih karena 8080 sering sudah dipakai, misalnya oleh XAMPP). Emulator mengunduh jar-nya sekali ke
`~/.cache/firebase/emulators`.

Pengembangan lokal:

```
npm run emulators      # terminal 1 (firebase emulators:start --project demo-jariyah)
npm run dev            # terminal 2, dengan env emulator di bawah
npm run test:emu       # tes rules dan API: menjalankan emulator lalu vitest project "emu"
```

Env untuk terminal 2 (jangan ditulis ke `.env.local` kalau file itu juga berisi kredensial asli):

```
NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true   # browser -> emulator
FIRESTORE_EMULATOR_HOST=127.0.0.1:8085    # Route Handler (firebase-admin) -> emulator Firestore
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 # Route Handler memverifikasi ID token dari emulator Auth
GCLOUD_PROJECT=demo-jariyah
```

Tanpa tiga variabel terakhir, `POST /api/runs` mencari kredensial asli dan gagal. Langkah main lokal ada di README.

`npm test` hanya menjalankan tes unit dan DOM (tanpa emulator).

Deploy rules dan index ke proyek asli **[pemilik]**: `firebase deploy --only firestore:rules,firestore:indexes`.

## 7. Deploy ke Vercel **[pemilik]**

1. Import repo di https://vercel.com/new (framework terdeteksi otomatis sebagai Next.js).
2. Isi semua env dari langkah 4 kecuali `NEXT_PUBLIC_USE_FIREBASE_EMULATORS` untuk **Production** (wajib). Preview
   boleh diisi juga, tapi tidak wajib. Kalau Preview diisi, ingat dua hal:
   - URL preview Vercel yang acak tidak ada di *Authorized domains* (langkah 4), jadi login Google gagal di sana.
   - Preview memakai kunci admin yang sama, jadi membaca dan menulis ke Firestore asli yang sama dengan produksi.
     Data uji dari preview ikut masuk ke data pemain sungguhan dan leaderboard.
3. `vercel.json` sudah ada di repo, isinya:
   ```json
   { "regions": ["sin1"], "crons": [{ "path": "/api/cron/reset-streaks", "schedule": "5 17 * * *" }] }
   ```
   (`sin1` = Singapura: Route Handler berjalan dekat Firestore di Jakarta. 17.05 UTC = 00.05 WIB. Vercel mengirim
   `Authorization: Bearer $CRON_SECRET` secara otomatis, jadi `CRON_SECRET`
   wajib diisi di env Production. Kalau kosong, endpoint cron selalu menjawab 401 dan streak putus tidak di-reset.)
4. Setelah deploy, tambahkan host produksi yang **persis** ke Firebase *Authentication → Settings → Authorized
   domains*, misalnya `dzikir-game.vercel.app` (lihat nama pastinya di Vercel → project → Domains), ditambah domain
   sendiri kalau ada. Daftar ini tidak menerima wildcard, jadi `*.vercel.app` tidak berlaku. **Jangan pernah menambahkan
   `vercel.app` saja**: itu mengizinkan situs siapa pun di Vercel memakai login proyek ini.
   URL preview Vercel yang acak (per commit) tidak ada di daftar, jadi login Google gagal di sana. Uji PRD §7 yang
   memakai Google dijalankan di host produksi, atau di alias preview tetap yang sudah ditambahkan ke daftar.
5. Cek: halaman terbuka, login tamu berjalan, model terunduh (langkah 5), dan level 1 bisa dimainkan dengan mic.
6. Cek cron: setelah 00.05 WIB, *Vercel → project → Cron Jobs* menampilkan panggilan `/api/cron/reset-streaks` dengan
   status 200.
7. Lanjutkan dengan uji di HP asli dan langkah lain di [daftar cek rilis](catatan/daftar-cek-rilis.md).

## 8. Pemeriksaan rutin sebelum menyerahkan pekerjaan

```
npm run lint
npm test
npm run test:emu
npm run build
```

Ditambah uji manual sesuai daftar PRD §7, di HP asli, untuk perubahan yang menyentuh pengenal suara atau layar main.
