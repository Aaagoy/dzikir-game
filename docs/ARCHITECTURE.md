# Arsitektur

Dokumen induk: [docs/superpowers/specs/2026-12-12-game-dzikir-design.md](superpowers/specs/2026-12-12-game-dzikir-design.md).
Kebutuhan produk: [docs/PRD.md](PRD.md).

## 1. Gambaran

```
┌──────────────────────── Browser (HP pemain) ────────────────────────┐
│  Next.js (React, App Router)                                        │
│   ├─ UI + tema (data-theme di <html>)                               │
│   ├─ Firebase Auth (anonim / email / Google)  → ID token            │
│   ├─ Baca langsung Firestore: users/{uid} milik sendiri, leaderboard│
│   └─ Mic → AudioWorklet → Web Worker                                │
│               └─ onnxruntime-web (WASM) + @tilawa/core              │
│                  model Zipformer (Cache Storage) → "bacaan ke-N"    │
│                  ⚠ audio TIDAK PERNAH keluar dari worker ini        │
└───────────────┬─────────────────────────────────────────────────────┘
                │ fetch /api/*  (Authorization: Bearer <ID token>)
┌───────────────▼──────────── Vercel (Next.js Route Handlers) ────────┐
│  verifikasi token (firebase-admin) → validasi → transaksi Firestore │
│  run level, streak (WIB, jam server), profil, merge tamu, cron      │
└───────────────┬─────────────────────────────────────────────────────┘
                │ firebase-admin
┌───────────────▼───────────────┐
│ Firestore (asia-southeast2)   │  Security Rules: klien hanya boleh BACA
│ users, nicknames, leaderboard,│  dokumen sendiri + leaderboard.
│ mergeTickets                  │  Semua TULIS lewat server.
└───────────────────────────────┘
```

Prinsip:
1. **Audio hanya ada di memori browser.** Yang keluar dari pengenal suara hanya kejadian "bacaan ke-N dikenali".
2. **Klien tidak pernah menulis ke Firestore.** Semua perubahan lewat Route Handler yang memverifikasi token.
3. **Server tidak percaya hitungan dari klien.** Server mencatat kapan level dimulai, lalu memeriksa apakah durasinya wajar.
4. **Logika bisnis berupa fungsi murni** di `src/lib/game/` dengan parameter `now`, supaya mudah dites.

## 2. Stack

| Bagian | Pilihan | Catatan |
|---|---|---|
| Framework | Next.js versi stabil terbaru, App Router, TypeScript strict | `src/` directory |
| Gaya | Tailwind CSS 4 | Token tema sebagai CSS variables (lihat DESIGN-SYSTEM) |
| Lint | ESLint (config bawaan Next.js) | `npm run lint` wajib lulus |
| Tes | Vitest (+ Testing Library untuk komponen) | Emulator Firebase untuk tes rules dan API |
| Auth | Firebase Authentication | Provider: Anonymous, Email/Password, Google |
| Database | Cloud Firestore, paket Spark | Region `asia-southeast2` (Jakarta) |
| Server | Next.js Route Handlers (runtime Node.js) + `firebase-admin` | Bukan Edge runtime, karena firebase-admin butuh Node |
| Suara | `@tilawa/core` 0.4.0 + `onnxruntime-web` (WASM, 1 thread) di Web Worker | Model `zipformer_a0w_ep1_a05.int8.onnx`, ±66 MB, NPL-1.2 |
| Animasi | `motion` (Framer Motion) + SVG | Hormati `prefers-reduced-motion` |
| Hosting | Vercel Hobby | Route Handler di region `sin1` (Singapura, dekat Firestore Jakarta), cron harian untuk reset streak |

## 3. Struktur folder

```
src/
  app/
    page.tsx                        Beranda (statis: tidak menunggu model atau Firestore; tombol Masuk/Daftar hanya membaca useAuth;
                                    "Main sekarang" ke /main/1 atau /main menurut penanda lokal jariyah:played)
    layout.tsx                      Font, boot script tema, ThemeProvider + AuthProvider (login tamu otomatis)
    dev/recognizer/page.tsx         Halaman debug pengenal suara (404 di produksi)
    dev/components/page.tsx         Etalase komponen game per tema (404 di produksi)
    main/page.tsx                   Peta level (merender main/map-screen.tsx)
    main/map-screen.tsx             Client: HUD + streak, LevelMap, pesan streak hampir putus, funfact dalam <dialog>
                                    Masih memuat setelah 15 dtk (MAP_LOAD_TIMEOUT_MS, useTimedOut): pesan + tombol "Muat ulang"
    main/[levelId]/page.tsx         Layar main: generateStaticParams 1–20, id lain notFound(); params dibaca di <Suspense>
    main/[levelId]/play-screen.tsx  Client: useReducer(playReducer) + satu RecognizerClient; fase reducer -> start/stop
                                    pengenal suara dan POST /api/runs, /api/runs/{runId}/complete; fase done -> suara
                                    finis (setelah client.stop), saklar "Suara finis" di bawah kartu funfact
    leaderboard/page.tsx            Leaderboard: HUD + SiteNav + keterangan urutan (merender leaderboard-screen.tsx)
    leaderboard/leaderboard-screen.tsx  Client: 50 teratas (displayLeaderboard, useWibToday), baris "Posisi kamu" dari
                                    GET /api/leaderboard/me, ajakan daftar untuk tamu, catatan untuk yang tersembunyi
                                    atau belum punya nickname
    profil/page.tsx                 Profil (merender profil/profile-screen.tsx); tamu diarahkan ke /daftar
    profil/profile-screen.tsx       Client: foto, nickname (CooldownButton), statistik, sembunyi dari leaderboard, tema,
                                    suara finis (profil/sound-section.tsx), password (hanya provider password), keluar,
                                    hapus akun dalam <dialog> (ketik HAPUS)
    daftar/page.tsx                 Daftar (upgrade tamu: nickname + email/password atau Google)
    masuk/page.tsx                  Masuk (email/password atau Google; progres tamu digabung)
    lupa-password/page.tsx          Kirim email reset password (pesan netral)
    lengkapi-profil/page.tsx        Pemain terdaftar tanpa nickname memilih nickname
    tentang/page.tsx                Statis: cara bermain, 20 level per bab (judul + funfact.references dari levels.ts),
                                    sumber (ChatHPT), pengenal suara di perangkat, lisensi NPL-1.2, batas anti-curang (§9)
    privasi/page.tsx                Statis: kebijakan privasi tanpa nama teknologi (data, yang tampil, lokasi, perangkat, hapus akun)
    api/
      runs/route.ts                         POST  mulai level
      runs/[runId]/complete/route.ts        POST  selesaikan level
      account/register/route.ts             POST  set nickname setelah link akun
      account/merge-ticket/route.ts         POST  (token tamu) buat tiket merge
      account/merge/route.ts                POST  (token akun lama) gabungkan progres tamu
      account/delete/route.ts               POST  hapus akun (masuk ≤ 5 menit lalu)
      nicknames/check/route.ts              GET   cek ketersediaan (tidak mengikat)
      profile/nickname/route.ts             POST  ganti nickname (jeda 7 hari)
      profile/avatar/route.ts               POST  ganti / hapus foto (jeda 7 hari)
      profile/settings/route.ts             POST  tema, sembunyi dari leaderboard
      leaderboard/me/route.ts               GET   peringkat pemain yang login
      cron/reset-streaks/route.ts           GET   dipanggil Vercel Cron
  content/
    levels.ts                       Isi 20 level (sumber kebenaran isi game)
  lib/
    firebase/client.ts              Inisialisasi SDK klien (app + Auth saja, tanpa Firestore)
    firebase/firestore.ts           getDb(): Firestore klien, hanya dimuat oleh usePlayer dan leaderboard-query
    firebase/leaderboard-query.ts   loadLeaderboard(): query 50 teratas (urutan index §5.3), disimpan di memori 60 detik,
                                    baca yang sedang berjalan dipakai bersama, gagal tidak disimpan
    firebase/leaderboard-cache.ts   Simpanan 60 detik itu + clearLeaderboardCache(), tanpa Firestore (dipanggil setelah
                                    ganti nickname, sembunyi/tampil, dan level selesai)
    firebase/admin.ts               Inisialisasi firebase-admin (server saja; menolak env emulator di produksi)
    firebase/auth-provider.tsx      Login anonim otomatis, useAuth(); getIdToken() mencoba login tamu sekali lagi;
                                    providers, email, refresh() setelah link, signOutToGuest()
    firebase/auth-errors.ts         SignInError: login tamu gagal lagi; authErrorMessage(): kode auth/* -> pesan Indonesia
    firebase/account.ts             Alur akun klien (daftar, masuk + gabung, reset, ganti password, hapus), useAccountDeps()
    firebase/use-player.ts          usePlayer(): onSnapshot users/{uid} (hanya baca, includeMetadataChanges supaya
                                    konfirmasi server atas dokumen kosong yang sudah ada di cache tetap sampai),
                                    status loading/error
    firebase/password-reset.ts      sendReset() + useResetDeps(): hanya Auth (tanpa usePlayer/Firestore)
    firebase/account-flash.ts       stepAfterAccount(): hasil alur akun -> langkah berikutnya; pesan sekali tampil
                                    untuk peta atau beranda (sessionStorage); jenis success, error, info
    firebase/use-account-flash.ts   useAccountFlash(): ambil pesan sekali tampil itu (peta, beranda setelah hapus akun)
    profile/avatar-compress.ts      compressAvatar(): crop tengah -> 256×256 WebP (JPEG kalau browser tidak bisa WebP),
                                    kualitas 0,85 turun 0,1 sampai ≤ 80 KB
    api/auth.ts                     verifyRequest(): ambil & verifikasi ID token -> { uid, isGuest, authTime }
    api/leaderboard-doc.ts          leaderboardDocFor(): isi leaderboard/{uid} atau null (dipakai semua penulis satu baris utuh)
    api/merge-ticket.ts             Tipe MergeTicket dan masa berlaku 10 menit
    api/client.ts                   apiPost() / apiGet(): ke /api/* dengan ID token, gagal jaringan -> kode NETWORK
    api/errors.ts                   Bentuk error API seragam, cooldownError() untuk COOLDOWN, pesan NICKNAME_INVALID dan
                                    AVATAR_INVALID
    game/streak.ts                  Fungsi murni: hitung streak
    game/play-machine.ts            Reducer murni layar main
    game/level-nodes.ts             Status tiap level di peta
    game/level-id.ts                parseLevelId(): segmen URL -> id level 1–20 atau null
    game/player.ts                  Dokumen users/{uid} -> PlayerView (progres + profil, nilai aman kalau field rusak)
    game/unlock.ts                  Level mana yang terbuka
    game/run-validation.ts          Cek durasi wajar
    game/cooldown.ts                Batas 7 hari
    game/nickname.ts                Normalisasi & validasi nickname
    game/merge.ts                   Gabungkan progres tamu ke akun
    game/leaderboard.ts             effectiveStreak, displayLeaderboard, toBoardRow (dokumen rusak dilewati)
    time/wib.ts                     Tanggal WIB dari Date server
    time/use-wib-today.ts           useWibToday(): tanggal WIB perangkat untuk tampilan, dibaca ulang tiap 60 detik
    time/use-now-minute.ts          useNowMinute(): jam perangkat (dibulatkan ke menit) untuk tampilan jeda 7 hari
    sound/finish-chime.ts           Suara finis: playFinishChime() dua nada OscillatorNode (±600 ms, gain ≤ 0,15, tanpa
                                    file audio), prepareFinishChime() membuat AudioContext di dalam klik Mulai,
                                    releaseFinishChime(), useFinishSound() + localStorage["jariyah:sound"] ("on"|"off")
    speech/recorder.ts              getUserMedia + AudioWorklet
    speech/engine-client.ts         Pembungkus komunikasi dengan worker
    speech/model-cache.ts           Unduh + simpan model di Cache Storage
    speech/use-mic-permission.ts    Hook: apakah situs sudah memegang izin mikrofon (Permissions API, hanya membaca)
    speech/protocol.ts              Tipe pesan main thread <-> worker
    speech/resample.ts              Resample 44,1/48 kHz -> 16 kHz (di worker)
    speech/support.ts               Cek WASM SIMD, AudioWorklet, getUserMedia
    speech/create-worker.ts         new Worker(...) untuk recognizer.worker.ts
    theme/                          Resolusi tema (auto → fajar/malam), provider
    theme/use-account-theme.ts      useApplyAccountTheme(player) dan useSaveAccountTheme(): tema ikut akun (§8)
  workers/
    recognizer.worker.ts            ORT + Tilawa, penghitung bacaan
  components/                       Komponen UI (lihat DESIGN-SYSTEM §7); game/read-page.tsx = kerangka /tentang, /privasi
public/
  audio-worklet/capture.js          AudioWorkletProcessor
  models/                           (gitignore) diunduh scripts/download-model.mjs
  ort/                              (gitignore) disalin scripts/copy-ort.mjs
scripts/
  copy-ort.mjs                      Salin file WASM onnxruntime ke public/ort
  download-model.mjs                Unduh model Tilawa ke public/models
firestore.rules
firestore.indexes.json
firebase.json                       Konfigurasi emulator & deploy rules
vercel.json                         Region fungsi (`sin1`) dan jadwal cron
.env.example
AGENTS.md, CLAUDE.md
docs/catatan/daftar-cek-rilis.md    Langkah pemilik sampai rilis (Firebase, model, Vercel, uji HP asli)
```

## 4. Isi level (`src/content/levels.ts`)

Isi level disimpan di repo, bukan di Firestore. Dipakai bersama oleh klien (tampilan + pengenal suara) dan server
(cek level terbuka, durasi minimal, total bacaan). Sumber teksnya hanya file riset.

```ts
export type Segment = {
  arabic: string;
  latin: string;
  phonemes: string;            // fonem Tilawa, diisi builder
};

export type LevelStep = {
  id: string;                  // mis. "lv3-takbir"
  arabic: string;
  latin: string;
  meaning: string;
  repeat: number;              // berapa kali dibaca (1 untuk bacaan panjang)
  phonemes?: string;           // untuk dzikir pendek yang diulang
  segments?: Segment[];        // untuk bacaan panjang: urutan penggalan yang harus dikenali
  minMsPerRep: number;         // durasi wajar minimal per bacaan, dipakai server
};

export type Level = {
  id: number;                  // 1..20, sekaligus urutan
  chapter: 1 | 2 | 3 | 4;
  title: string;               // mis. "Subhanallah"
  trial: boolean;              // true untuk level 1..3
  timeHint: "after-salah" | "after-subuh" | "after-maghrib" | "morning-evening" | "daily";
  steps: LevelStep[];          // Lv 3 = [takbir 33, tahlil 1]; Lv 4 = [istighfar 3, antas-salam 1]
  targetIsGameOnly: boolean;   // level bertanda * di file riset
  funfact: {
    body: string;              // redaksi sesuai naskah Tarjih
    references: string[];      // mis. ["HR Muslim 597", "Kitab Zikir Doa"]
    note?: string;             // wajib untuk targetIsGameOnly
  };
};
```

Aturan:
- Total bacaan level = jumlah `repeat` (atau jumlah segmen) semua step, dihitung server dari file ini.
- `minMsPerRep` diset konservatif (sekitar 50–60% dari kecepatan baca normal), lalu disetel saat uji.
- Tes wajib memastikan ada 20 level, id 1..20 berurutan, level 1–3 `trial: true`, dan setiap level `targetIsGameOnly` punya `note`.

## 5. Data (Firestore)

### 5.1 Koleksi

**`users/{uid}`** (dibaca pemiliknya, ditulis hanya oleh server)

| Field | Tipe | Keterangan |
|---|---|---|
| `isAnonymous` | bool | |
| `nickname` | string \| null | null untuk tamu |
| `nicknameLower` | string \| null | |
| `nicknameChangedAt` | Timestamp \| null | null = belum pernah ganti (nickname pertama tidak dihitung) |
| `avatar` | string \| null | data URL WebP 256×256 (JPEG kalau browser tidak bisa membuat WebP, misalnya Safari), maks 80 KB |
| `avatarChangedAt` | Timestamp \| null | |
| `theme` | `"auto" \| "fajar" \| "malam" \| "arcade"` | |
| `hideFromLeaderboard` | bool | |
| `levels` | map `{ [levelId]: { firstCompletedAt, lastCompletedAt, timesCompleted } }` | |
| `totalReadings` | number | |
| `streak` | `{ current, best, lastActiveDate: "YYYY-MM-DD" \| null, since: "YYYY-MM-DD" \| null }` | tanggal WIB |
| `activeRun` | `{ runId, levelId, startedAt } \| null` | hanya satu run aktif per pemain |
| `lastCompletedRun` | `{ runId, result } \| null` | run terakhir yang selesai; `result` = body 200 `complete` persis. Hanya yang terakhir disimpan (dokumen lama boleh belum punya field ini) |
| `createdAt`, `updatedAt` | Timestamp | |

**`nicknames/{nicknameLower}`**: `{ uid, createdAt }`. Menjamin nickname unik. Tidak bisa dibaca klien.

**`leaderboard/{uid}`** (dibaca publik, ditulis server). Hanya ada untuk pemain terdaftar yang tidak bersembunyi.

| Field | Tipe |
|---|---|
| `nickname` | string |
| `currentStreak`, `bestStreak`, `totalReadings` | number |
| `lastActiveDate`, `streakSince` | `"YYYY-MM-DD"` \| null |

ID dokumennya uid pemain (kode pemain acak dari Firebase Auth). Tidak ada stempel waktu di dokumen ini: dokumennya bisa
dibaca siapa saja, jadi jam selesai level tidak boleh ikut terbaca (`/privasi` mendaftar field yang sama persis).

**`mergeTickets/{ticketId}`**: `{ guestUid, createdAt, expiresAt (+10 menit), used }`. Tidak bisa dibaca klien. Tiket
tetap tersimpan setelah dipakai atau kedaluwarsa, dan tidak dihapus saat akun dihapus (belum ada pembersihan; `/privasi`
menyebutkannya).

### 5.2 Yang tidak disimpan

Audio, potongan audio, fitur audio, transkrip, skor pengenalan, IP (tetap terkirim bersama request dan diproses
Firebase serta Vercel menurut kebijakan mereka, tapi tidak disimpan Jariyah), lokasi. Analitik pihak ketiga juga tidak dipasang
di versi ini.

Di browser (bukan Firestore): `localStorage["jariyah:theme"]` (§8), `localStorage["jariyah:sound"]` (saklar suara finis,
`"on" | "off"`, default `"on"`, tidak ikut akun), `localStorage["jariyah:played"]` (`"1"` setelah level selesai atau
saat peta menampilkan progres; hanya menentukan tujuan "Main sekarang" di beranda, `src/lib/play-history.ts`), `sessionStorage["jariyah:account-flash"]` (pesan sekali tampil), sesi
Firebase Auth, dan model di Cache Storage `tilawa-model-v1` (§7.3). Halaman `/privasi` menjelaskan semua ini dengan
bahasa umum, tanpa nama teknologi, penyedia, atau kunci penyimpanan; kalau data yang disimpan berubah, halaman itu ikut
diubah.

### 5.3 Index

Composite index di `firestore.indexes.json` (emulator tidak memeriksa index, jadi tiga baris ini wajib ikut di-deploy):
- `leaderboard`: `currentStreak desc, totalReadings desc, streakSince asc` (daftar leaderboard di klien).
- `leaderboard`: `currentStreak asc, totalReadings asc` (hitungan kedua `GET /api/leaderboard/me`:
  `currentStreak == s && totalReadings > t`).
- `users`: `streak.lastActiveDate asc, streak.current asc` (cron reset streak: dua filter rentang
  `streak.lastActiveDate < kemarin` dan `streak.current > 0`, diurutkan eksplisit dengan urutan yang sama).

### 5.4 Security Rules (inti)

```
match /users/{uid}       { allow read: if request.auth.uid == uid; allow write: if false; }
match /leaderboard/{uid} { allow read: if true;                   allow write: if false; }
match /{document=**}     { allow read, write: if false; }
```

Rules wajib dites dengan `@firebase/rules-unit-testing` di emulator.

## 6. API dan alur penting

Semua endpoint:
- Membaca header `Authorization: Bearer <Firebase ID token>`, diverifikasi dengan `admin.auth().verifyIdToken()`.
  Tamu dikenali dari `decoded.firebase.sign_in_provider === "anonymous"`.
- Mengembalikan error seragam: `{ "error": { "code": "...", "message": "...", "availableAt"?: "ISO" } }`.
  Kode: `UNAUTHENTICATED`, `INVALID_REQUEST`, `TRIAL_LIMIT`, `LEVEL_LOCKED`, `RUN_NOT_FOUND`, `TOO_FAST`, `COOLDOWN`,
  `NICKNAME_TAKEN`, `NICKNAME_INVALID`, `AVATAR_INVALID`, `MERGE_TICKET_INVALID`, `REAUTH_REQUIRED`, `NOT_REGISTERED`,
  `INTERNAL`.
  Pembentuknya `apiError(code, message, extra?)` di `src/lib/api/errors.ts`; pesan dalam bahasa Indonesia.

  | Kode | Status | Kapan |
  |---|---|---|
  | `UNAUTHENTICATED` | 401 | header `Authorization` tidak ada, atau ID token tidak valid: semua galat `auth/*` dari `verifyIdToken`, termasuk saat server kunci publik Google tidak terjangkau (firebase-admin melaporkannya sebagai `auth/argument-error`). Galat selain `auth/*` menjadi `INTERNAL`; dalam praktik itu galat inisialisasi atau kredensial firebase-admin, atau penjaga yang menolak host emulator di produksi |
  | `INVALID_REQUEST` | 400 | input gagal validasi `zod` (misalnya `levelId` bukan bilangan bulat 1–20, `runId` bukan UUID) |
  | `TRIAL_LIMIT` | 403 | tamu meminta level di atas 3 |
  | `LEVEL_LOCKED` | 403 | level sebelumnya belum selesai |
  | `RUN_NOT_FOUND` | 404 | `runId` bukan `activeRun` saat ini, atau run sudah kedaluwarsa |
  | `TOO_FAST` | 422 | durasi run di bawah batas wajar |
  | `COOLDOWN` | 429 | nickname atau foto diganti sebelum 7 × 24 jam; `availableAt` (ISO) diisi, pesan "Bisa diganti lagi pada {tanggal}." dengan `formatWibLongDate` |
  | `NICKNAME_TAKEN` | 409 | nickname (tanpa beda huruf besar/kecil) sudah dipakai pemain lain |
  | `NICKNAME_INVALID` | 400 | `validateNickname` gagal: format ("Nickname 3–20 karakter: huruf, angka, spasi, atau _.") atau kata kasar ("Nickname ini tidak bisa dipakai.") |
  | `AVATAR_INVALID` | 400 | foto bukan data URL WebP atau JPEG (dicek dari isi file, bukan hanya label) atau lebih dari 80 KB: "Foto harus berformat WebP atau JPEG dan paling besar 80 KB." |
  | `MERGE_TICKET_INVALID` | 400 | tiket merge tidak ada, sudah dipakai, kedaluwarsa, milik pemanggil sendiri, atau tamunya sudah bukan anonim |
  | `REAUTH_REQUIRED` | 401 | hapus akun dengan token yang masuknya (`auth_time`) lebih dari 5 menit lalu |
  | `NOT_REGISTERED` | 403 | token tamu memanggil endpoint khusus pemain terdaftar |
  | `INTERNAL` | 500 | galat tak terduga; detailnya tidak dikirim ke klien |

  Galat tak terduga dicatat di log server dengan `logRouteError(route, err)` (`src/lib/api/errors.ts`): hanya rute, `name`,
  dan `message` galat. Body request, token, dan data pemain tidak pernah dicatat.
- Memakai runtime Node.js. Karena `cacheComponents` aktif, Route Handler **tidak** menulis
  `export const runtime = "nodejs"` (Next 16 menolaknya); Node.js sudah menjadi bawaan.
- Memakai transaksi Firestore untuk setiap perubahan yang menyentuh lebih dari satu dokumen.
- Membuat dokumen `users/{uid}` secara malas (lazy) kalau belum ada, saat request pertama.

### 6.1 Waktu dan tanggal

- "Sekarang" selalu dari jam server (`new Date()` di Route Handler, atau `FieldValue.serverTimestamp()`).
- Tanggal WIB: `src/lib/time/wib.ts` → `toWibDate(date): "YYYY-MM-DD"` (pakai `Intl.DateTimeFormat` zona `Asia/Jakarta`).

### 6.2 Main level

```
Klien                                   Server
 │ POST /api/runs {levelId}  ──────────▶ cek token
 │                                       tamu & levelId > 3        → TRIAL_LIMIT
 │                                       level belum terbuka       → LEVEL_LOCKED
 │                                       users.activeRun = {runId, levelId, startedAt: now}
 │ ◀──────────────────────── {runId}
 │ (pemain membaca, worker menghitung)
 │ POST /api/runs/{runId}/complete ────▶ runId = lastCompletedRun.runId? → body 200 yang tersimpan, tanpa perubahan
 │                                       activeRun cocok?           → RUN_NOT_FOUND
 │                                       elapsed = now − startedAt
 │                                       elapsed < Σ(repeat × minMsPerRep) → TOO_FAST
 │                                       elapsed > 3 jam            → RUN_NOT_FOUND (kedaluwarsa)
 │                                       transaksi:
 │                                         levels[id] diperbarui, totalReadings += total level
 │                                         streak = nextStreak(streak, toWibDate(now))
 │                                         activeRun = null
 │                                         leaderboard/{uid} diperbarui (kalau terdaftar & tidak sembunyi)
 │ ◀──────────── {streak, totalReadings, nextLevelUnlocked}
```

Run yang dimulai ulang menimpa `activeRun` sebelumnya. Level terbuka: level 1 selalu terbuka, dan level N terbuka kalau
`levels[N-1]` ada.

Bentuk request dan respons (kode: `src/app/api/runs/route.ts` dan `src/app/api/runs/[runId]/complete/route.ts`):

| Endpoint | Body | Respons 200 | Error |
|---|---|---|---|
| `POST /api/runs` | `{ "levelId": 1..20 }` | `{ "runId": "<uuid>" }` | `UNAUTHENTICATED`, `INVALID_REQUEST`, `TRIAL_LIMIT`, `LEVEL_LOCKED`, `INTERNAL` |
| `POST /api/runs/{runId}/complete` | tidak ada | `{ "streak": { current, best, lastActiveDate, since }, "totalReadings": number, "nextLevelUnlocked": boolean }` | `UNAUTHENTICATED`, `INVALID_REQUEST`, `RUN_NOT_FOUND`, `TOO_FAST`, `INTERNAL` |

- `levels[id]` = `{ firstCompletedAt, lastCompletedAt, timesCompleted }`. `totalReadings` di respons adalah total baru.
- `nextLevelUnlocked` = level berikutnya ada dan `canStartLevel(berikutnya, levelSelesai, isGuest) === "ok"`. Jadi tamu
  yang menyelesaikan Lv 3 menerima `false`.
- Run kedaluwarsa (> 3 jam) dihapus dari `activeRun` dan tidak dihitung. `TOO_FAST` membiarkan `activeRun` tetap ada.
- `complete` idempoten untuk run terakhir: transaksi yang berhasil menyimpan `lastCompletedRun = { runId, result }`
  (`result` = body 200 persis). Complete kedua dengan `runId` yang sama mengembalikan hasil yang sama (200) tanpa
  menghitung dua kali: level, `totalReadings`, streak, leaderboard, dan `updatedAt` tidak berubah. Ini membuat "Coba
  kirim lagi" aman ketika respons pertama hilang. `runId` lain yang tidak dikenal atau sudah lewat (termasuk run yang
  selesai sebelum run terakhir) tetap `RUN_NOT_FOUND`.
- Di layar main, kegagalan `complete` selain `TOO_FAST` dan `RUN_NOT_FOUND` (misalnya `NETWORK`, `INTERNAL`, halaman
  galat gateway 5xx, `UNAUTHENTICATED`) menawarkan "Coba kirim lagi" dengan `runId` yang sama. `TOO_FAST` menawarkan
  "Ulangi"; `RUN_NOT_FOUND` menawarkan "Mulai lagi".
- Kedua handler mengekspor fungsi inti `startRun(req, now)` dan `completeRun(req, runId, now)`; `POST` memanggilnya
  dengan `new Date()`, sehingga tes emulator bisa menyuntikkan waktu.

### 6.3 Tamu mendaftar (upgrade) dan penggabungan

**Jalur normal (akun belum ada):**
1. Klien mengecek nickname lewat `GET /api/nicknames/check?n=` (hanya informasi, tidak mengikat).
2. Klien menautkan akun tamu: `linkWithCredential(user, EmailAuthProvider.credential(email, pw))` atau
   `linkWithPopup(user, new GoogleAuthProvider())`. Uid tetap sama, jadi semua data ikut.
3. Klien memanggil `POST /api/account/register {nickname}` dengan token baru. Server dalam satu transaksi:
   membuat `nicknames/{lower}` (gagal → `NICKNAME_TAKEN`), mengisi `nickname`, `nicknameLower`, `isAnonymous=false`,
   `nicknameChangedAt=null` (dokumen user dibuat kalau belum ada), lalu menulis `leaderboard/{uid}` lewat
   `leaderboardDocFor` (tidak ditulis kalau pemain bersembunyi).
4. Kalau langkah 3 gagal karena nickname sudah dipakai, akun tetap terdaftar tanpa nickname. Aplikasi menampilkan
   layar "Lengkapi profil" sampai nickname berhasil diset. Pemain terdaftar tanpa nickname tidak tampil di leaderboard.

**Jalur gabung.** Dipakai setiap kali tamu yang **punya progres** (minimal satu level selesai) masuk ke akun yang sudah
ada: baik karena penautan gagal (`auth/credential-already-in-use` / `auth/email-already-in-use`), maupun lewat halaman
Masuk biasa. Tamu tanpa progres langsung masuk tanpa merge. Setelah merge, tampilkan toast
"Progres tamu digabung ke akunmu".
1. Klien mendeteksi bahwa user saat ini anonim dan punya progres.
2. Selagi masih login sebagai tamu, klien memanggil `POST /api/account/merge-ticket`, dan server mengembalikan `ticketId`.
3. Klien masuk ke akun lama (`signInWithCredential` dari error Google, atau `signInWithEmailAndPassword`).
4. Klien memanggil `POST /api/account/merge {ticketId}` dengan token akun lama. Server memvalidasi tiket
   (belum dipakai, belum kedaluwarsa, guestUid masih anonim), lalu dalam satu transaksi:
   - `levels`: gabungan keduanya (`timesCompleted` dijumlah, `firstCompletedAt` yang paling awal).
   - `totalReadings`: dijumlah.
   - `streak`: lihat aturan `mergeStreak` di bawah.
   - Dokumen tamu dihapus, tiket ditandai `used`, dan leaderboard akun lama diperbarui.
   - User Auth tamu dihapus lewat `admin.auth().deleteUser(guestUid)` (di luar transaksi; kalau gagal cukup dicatat).
5. Logika penggabungan ditulis sebagai fungsi murni `mergeProgress(target, guest)` dan dites.

Sisi klien (`src/lib/firebase/account.ts`). Setiap fungsi menerima `deps` (fungsi `firebase/auth`, `apiPost`, `auth`,
`refresh`, `signOutToGuest`, progres tamu, tema lokal; `useAccountDeps()` merakitnya) dan mengembalikan union
`ok | needs-nickname | merged | error`, tidak melempar galat.
- Progres tamu dibaca dari `usePlayer().player.completedIds`. Kalau belum terbaca, gabung tetap dijalankan supaya aman
  (tamu tanpa dokumen hanya menandai tiket terpakai).
- Tiket diminta selagi masih tamu, sebelum masuk. Kalau tiket gagal, tidak jadi masuk sehingga progres tamu aman.
  Kalau merge gagal setelah masuk, pemain tetap masuk. Galat `NETWORK`/`INTERNAL` diulang sekali dengan tiket yang
  sama. Kalau ulangan itu mendapat `MERGE_TICKET_INVALID`, percobaan pertama dianggap sudah berhasil (tiketnya terpakai,
  hanya jawabannya yang hilang), jadi hasilnya `merged`. Kalau tetap gagal, pesannya "Kamu sudah masuk, tapi progres
  tamu belum berhasil digabung."
- Setelah link berhasil: `refresh()` (token baru + `reload`, supaya `isGuest` berubah), lalu `register`. Galat apa pun
  dari `register` setelah link memberi `needs-nickname` (akun sudah terdaftar, tinggal lengkapi profil).
- Email yang sudah terdaftar saat daftar: masuk dengan password yang sama. Password salah →
  "Email ini sudah terdaftar. Masuk dengan password akun itu."
- "Masuk dengan Google" untuk tamu juga memakai `linkWithPopup` lebih dulu (popup dibuka langsung dari ketukan, jadi
  tidak diblokir browser). Akun Google yang sudah ada → jalur gabung lewat `signInWithCredential`. Akun Google baru →
  uid tamu tetap, progres ikut, dan hasilnya `needs-nickname`.
- Lupa password (`src/lib/firebase/password-reset.ts`, hanya Auth, supaya `/lupa-password` tidak memuat Firestore;
  `account.ts` mengekspornya ulang): pesannya selalu "Kalau email itu terdaftar, tautan reset sudah dikirim." Hanya galat yang tidak
  membocorkan apa pun (format email, koneksi, terlalu banyak percobaan) yang ditampilkan.
- Keluar = `signOutToGuest()`: `signOut`, lalu tepat satu tamu anonim baru (berbagi login tamu yang sedang berjalan).

Halaman (`/daftar`, `/masuk`, `/lupa-password`, `/lengkapi-profil`):
- Hasil alur dipetakan oleh `stepAfterAccount` (`src/lib/firebase/account-flash.ts`): `ok` → `/main`; `merged` →
  `/main` dengan toast "Progres tamu digabung ke akunmu"; `needs-nickname` tanpa pesan → `/lengkapi-profil`;
  `needs-nickname` dengan pesan (nickname ditolak setelah akun tertaut) → `/daftar` tetap terbuka dengan form nickname
  saja dan pesannya di bawah field; `error` saat akun terdaftar sudah masuk (merge gagal) → `/main` dengan toast galat;
  `error` lain → pesan di bawah field yang bersangkutan (email/password) atau di bawah tombolnya.
- Pesan sekali tampil untuk peta disimpan di `sessionStorage` (`jariyah:account-flash`), bukan di query URL: tautan
  yang dibagikan atau di-bookmark tidak bisa memunculkannya, dan muat ulang setelah tampil tidak mengulanginya. Peta
  mengambil (lalu menghapus) pesan itu setiap kali halamannya tampil, dan membuang toast-nya saat halaman disembunyikan,
  jadi pesan hanya tampil sekali. Pengulangan efek oleh Strict Mode (di tugas yang sama) memakai salinan di ref.
- Cek nickname (`GET /api/nicknames/check`) jalan 400 ms setelah ketikan terakhir, hanya sebagai informasi: jawaban
  lama diabaikan dan submit tidak pernah ditahan olehnya.
- Pemain terdaftar yang membuka `/daftar` atau `/masuk` diarahkan ke `/profil` (atau `/lengkapi-profil` kalau belum
  punya nickname); selama itu halaman menampilkan "Membuka akunmu…", bukan form. Kalau profilnya gagal dimuat
  (`usePlayer().error`), halaman tetap mengarahkan ke `/profil`, yang menampilkan galat muat, jadi layar memuat tidak
  menggantung. `/lengkapi-profil` mengarahkan tamu ke `/daftar` dan pemain yang sudah punya nickname ke `/main`.
- Peta menampilkan kartu "Lengkapi profil" untuk pemain terdaftar tanpa nickname.
- Tombol yang sedang memuat memakai `aria-disabled` (bukan `disabled`), jadi fokus tidak hilang, dan klik maupun Enter
  tidak mengirim ulang.

Rincian server:
- Tiket valid kalau ada, belum dipakai, `expiresAt > now`, `guestUid` bukan pemanggil, dan user Auth tamu masih ada
  serta masih anonim (`getUser(guestUid).providerData` kosong). Pemeriksaan Auth berjalan sebelum transaksi (Auth tidak
  bisa dibaca di dalam transaksi); syarat lain diperiksa ulang di dalam transaksi, sehingga tiket yang sama hanya bisa
  dipakai sekali. Tiket tidak valid → `MERGE_TICKET_INVALID` tanpa perubahan apa pun.
- Akun tujuan mempertahankan profil, tema, `hideFromLeaderboard`, dan `activeRun`/`lastCompletedRun`-nya sendiri.
  `activeRun` dan `lastCompletedRun` tamu dibuang. Dokumen akun dibuat kalau belum ada.
- Tamu tanpa dokumen `users`: tiket hanya ditandai `used`, data akun tidak berubah, dan user Auth tamu tetap dihapus.
- Leaderboard ditulis lewat `leaderboardDocFor` (hanya kalau akun punya nickname dan tidak bersembunyi).
- Setiap penulis yang menyusun satu baris `leaderboard/{uid}` utuh (complete, register, merge, ganti nickname,
  pengaturan) memakai `leaderboardDocFor(user)` di `src/lib/api/leaderboard-doc.ts`. Fungsi ini mengembalikan null untuk
  tamu, pemain tanpa nickname, dan pemain yang bersembunyi. Cron tidak menyusun baris: ia hanya mengubah
  `currentStreak` menjadi 0 pada baris yang sudah ada.

Bentuk request dan respons (kode: `src/app/api/nicknames/check/route.ts`, `src/app/api/account/*/route.ts`):

| Endpoint | Token | Body | Respons 200 | Error |
|---|---|---|---|---|
| `GET /api/nicknames/check?n=` | apa pun | tidak ada | `{ "available": boolean, "reason"?: "FORMAT" \| "BLOCKED" \| "TAKEN" }` (nickname milik pemanggil sendiri dianggap tersedia) | `UNAUTHENTICATED`, `INVALID_REQUEST` (`n` tidak ada), `INTERNAL` |
| `POST /api/account/register` | terdaftar | `{ "nickname": string }` | `{ "nickname": "<hasil normalisasi>" }`. Nickname yang sama dikirim ulang: 200 tanpa perubahan | `UNAUTHENTICATED`, `NOT_REGISTERED`, `INVALID_REQUEST` (juga "Ganti nickname lewat halaman Profil." kalau sudah punya nickname lain), `NICKNAME_INVALID`, `NICKNAME_TAKEN`, `INTERNAL` |
| `POST /api/account/merge-ticket` | tamu | tidak ada | `{ "ticketId": "<uuid>" }`; tiket berlaku 10 menit | `UNAUTHENTICATED`, `INVALID_REQUEST` (token terdaftar), `INTERNAL` |
| `POST /api/account/merge` | terdaftar | `{ "ticketId": "<uuid>" }` | `{ "merged": true, "streak": { current, best, lastActiveDate, since }, "totalReadings": number }` | `UNAUTHENTICATED`, `NOT_REGISTERED`, `INVALID_REQUEST`, `MERGE_TICKET_INVALID`, `INTERNAL` |
| `POST /api/account/delete` | terdaftar | `{ "confirm": "HAPUS" }` | `{ "deleted": true }` | `UNAUTHENTICATED`, `NOT_REGISTERED`, `INVALID_REQUEST`, `REAUTH_REQUIRED`, `INTERNAL` |

Setiap handler mengekspor fungsi inti (`checkNickname`, `registerAccount`, `createMergeTicket`, `mergeAccount`,
`deleteAccount`) yang menerima `(req, now)`; `GET`/`POST` memanggilnya dengan `new Date()`.

**Aturan `mergeStreak(a, b)`.** Setiap streak adalah rentang hari berturut-turut `[since, lastActiveDate]`.
- Kalau salah satu kosong, pakai yang lain.
- Urutkan supaya `B` adalah yang `lastActiveDate`-nya lebih baru (atau sama).
- Kalau kedua rentang bersambung atau tumpang tindih (`B.since ≤ A.lastActiveDate + 1 hari`):
  `since = min(A.since, B.since)`, `lastActiveDate = B.lastActiveDate`, dan `current` = jumlah hari dari `since` sampai `lastActiveDate`.
- Kalau tidak bersambung, hasilnya `B`.
- `best = max(A.best, B.best, current)`.

Contoh wajib di tes: akun lama streak 30 (terakhir aktif kemarin) + tamu yang main hari ini (streak 1) → streak 31.
Contoh lain: akun lama terakhir aktif 3 hari lalu + tamu hari ini → streak 1, best tetap 30.

### 6.4 Profil

| Endpoint | Validasi | Efek |
|---|---|---|
| `POST /api/profile/nickname {nickname}` | terdaftar (tamu → `NOT_REGISTERED`); sudah punya nickname (belum → `INVALID_REQUEST` "Lengkapi profil dulu."); `validateNickname` (3–20, `[A-Za-z0-9 _]`, trim, spasi ganda dirapikan, filter kata kasar) → `NICKNAME_INVALID`; `canChange(nicknameChangedAt, now)` gagal → `COOLDOWN` dengan `availableAt`; dipakai pemain lain → `NICKNAME_TAKEN` | Satu transaksi: hapus `nicknames/{lama}` (kalau key-nya berubah dan masih milik pemain ini), buat `nicknames/{baru}`, perbarui user + leaderboard (`leaderboardDocFor`), `nicknameChangedAt = now`. Ganti huruf besar/kecil saja dihitung sebagai penggantian (key tetap). Mengirim nickname yang sama persis tidak mengubah apa pun (aman diulang). Respons `{ nickname, nextChangeAt }` (ISO). |
| `POST /api/profile/avatar {avatar \| null}` | terdaftar (tamu → `NOT_REGISTERED`); diawali `data:image/webp;base64,` atau `data:image/jpeg;base64,`, base64 valid, hasil decode ≤ 80 × 1024 byte, dan kepala file cocok dengan labelnya (WebP `RIFF....WEBP`, JPEG `FF D8 FF`), selain itu `AVATAR_INVALID`; cooldown 7 hari dari `avatarChangedAt` | Perbarui `avatar`, `avatarChangedAt = now`. `null` = hapus foto, juga dihitung sebagai penggantian. Mengirim nilai yang sama dengan yang tersimpan tidak mengubah apa pun. Foto **tidak pernah** ditulis ke leaderboard. Respons `{ nextChangeAt }` (ISO). |
| `POST /api/profile/settings {theme?, hideFromLeaderboard?}` | minimal satu field; `theme` ∈ `auto \| fajar \| malam \| arcade`; `hideFromLeaderboard` boolean; tema boleh untuk tamu, tamu yang mengirim `hideFromLeaderboard` → `NOT_REGISTERED` | Satu transaksi (dokumen user dibuat malas kalau belum ada). Sembunyi = hapus `leaderboard/{uid}`; tidak sembunyi = buat lagi lewat `leaderboardDocFor`. Respons `{ theme, hideFromLeaderboard }`. |
| `POST /api/account/delete {confirm: "HAPUS"}` | terdaftar (tamu → `NOT_REGISTERED`); `confirm` harus persis `"HAPUS"` (selain itu `INVALID_REQUEST`); token baru: `now − auth_time ≤ 5 menit`, selain itu `REAUTH_REQUIRED` tanpa menghapus apa pun | Satu transaksi: hapus `users/{uid}`, `nicknames/{lower}` (hanya kalau masih milik pemain ini), dan `leaderboard/{uid}`. Setelah itu `admin.auth().deleteUser(uid)`; user yang sudah tidak ada dianggap berhasil, galat lain → `INTERNAL` dan klien boleh mengulang. Respons `{ "deleted": true }`. Klien kembali menjadi tamu baru. |

Ganti password tidak lewat API: klien memanggil `reauthenticateWithCredential` (password lama), `updatePassword`, lalu
`reauthenticateWithCredential` sekali lagi dengan password baru. Langkah terakhir perlu karena `updatePassword` mencabut
token dari login sebelum waktu itu; kalau masuk ulang tadi jatuh di detik sebelumnya, semua token berikutnya dianggap
dicabut di tempat yang memeriksa pencabutan (firebase-admin selalu memeriksanya di emulator), sehingga API menjawab
`UNAUTHENTICATED`. Di produksi `verifyRequest` (`src/lib/api/auth.ts`) memanggil `verifyIdToken` tanpa `checkRevoked`,
jadi pencabutan itu tidak diperiksa dan langkah terakhir hanya berjaga-jaga (misalnya kalau pemeriksaan pencabutan
kelak dinyalakan). Kalau langkah terakhir gagal, password tetap sudah berganti. Hanya tampil kalau akun punya provider
`password`.

Kompresi foto di klien (`src/lib/profile/avatar-compress.ts`): hanya JPG/PNG/WebP, lalu `createImageBitmap` dengan
`imageOrientation: "from-image"` (orientasi EXIF dipakai). Foto yang sisi pendeknya di atas 512 px sudah dikecilkan saat
di-decode (`resizeWidth` saja, dihitung dari ukuran `<img>`, supaya browser yang menjaga rasio sisi dan foto 48 MP tidak
pernah utuh di memori). Setelah itu crop
tengah (persegi) → canvas 256×256 → `toBlob("image/webp", q)`. `q` mulai 0.85 lalu turun 0.1 sampai paling rendah 0.35,
sampai ukurannya ≤ 80 KB; kalau tetap terlalu besar, foto ditolak dengan pesan. Kalau browser mengembalikan jenis lain
untuk WebP (Safari memberi PNG), langkah yang sama diulang dengan `image/jpeg` (latar putih untuk bagian transparan).
Foto hasil kompresi ditampilkan sebagai pratinjau dulu dan baru dikirim setelah pemain menekan "Pasang foto", karena
penggantian memulai jeda 7 hari. Menghapus foto juga meminta konfirmasi sekali.

Fungsi murni `cooldown.ts`: `canChange(lastChangedAt, now) → { ok, availableAt }`, dengan jarak 7 × 24 jam.

### 6.5 Streak dan leaderboard

Fungsi murni `nextStreak(prev, today)`:
- `prev.lastActiveDate === today` → tidak berubah.
- `prev.lastActiveDate === kemarin(today)` → `current + 1`.
- selain itu → `current = 1`, `since = today`.
- `best = max(best, current)`.

Streak yang sudah putus tidak boleh tetap tampil tinggi di leaderboard. Ada dua lapis penjagaan:
1. **Cron harian** (`vercel.json`, jadwal `5 17 * * *` UTC = 00.05 WIB) memanggil `GET /api/cron/reset-streaks`
   dengan header `Authorization: Bearer ${CRON_SECRET}`. Header yang tidak cocok, atau `CRON_SECRET` kosong/tidak ada,
   dijawab 401 `UNAUTHENTICATED`. Endpoint ini mencari `users` dengan `streak.lastActiveDate < kemarin` (WIB dari
   `now`) dan `streak.current > 0` (index di §5.3), berhalaman 200 user dengan `startAfter`. Tiap halaman adalah satu
   transaksi (paling banyak 400 tulis) yang membaca ulang user-nya, lalu mengubah `streak.current = 0` dan
   `leaderboard/{uid}.currentStreak = 0` kalau dokumennya ada. `best` dan `since` tidak disentuh. Karena dibaca ulang
   dalam transaksi, pemain yang menyelesaikan level tepat saat cron berjalan tidak kehilangan streak barunya.
   Respons `{ "reset": number }`.
   Catatan: cron di Vercel Hobby hanya dijamin jalan di dalam jam yang dijadwalkan.
2. **Pengaman saat tampil**: klien dan `GET /api/leaderboard/me` menganggap streak 0 kalau `lastActiveDate < kemarin`
   (WIB), dan baris seperti itu dipindahkan ke bawah.

Streak yang tersimpan selalu diputuskan server (jam server, WIB); tampilan streak dan ajakan "supaya streak tidak
putus" di klien memakai jam perangkat (`useWibToday()`, dibaca ulang tiap 60 detik dan saat tab tampil lagi, jadi
berganti pada 00.00 WIB), sehingga jam HP yang salah hanya memengaruhi tampilan.

Query leaderboard di klien: `orderBy currentStreak desc, totalReadings desc, streakSince asc, limit 50`, lewat
`loadLeaderboard()` (`getDocs` sekali, bukan listener) yang menyimpan hasilnya di memori 60 detik. Simpanan itu dibuang
(`clearLeaderboardCache()` di `leaderboard-cache.ts`, modul tanpa Firestore) setelah ganti nickname, sembunyi/tampil di
leaderboard, dan level selesai berhasil, jadi baris pemain sendiri tidak tertinggal; baca yang masih berjalan saat
dibuang tidak disimpan. Hasilnya diurutkan
ulang dengan `displayLeaderboard(rows, useWibToday())`. Pemain terdaftar yang barisnya ada di 50 itu ditandai "Kamu" di
tempatnya; yang tidak ada (dan punya nickname serta tidak bersembunyi) memanggil `GET /api/leaderboard/me` untuk baris
"Posisi kamu". Tamu, pemain yang bersembunyi, dan pemain tanpa nickname tidak memanggilnya: mereka mendapat catatan
netral, dan baris lamanya sendiri (dari hasil yang masih disimpan) langsung disembunyikan.
Karena daftar (50 teratas menurut nilai tersimpan) dan peringkat `me` (perkiraan) bisa sedikit berbeda selama masih ada
streak tersimpan yang sudah putus, halaman menampilkan catatan netral "Peringkat diperbarui setiap tengah malam WIB, jadi
urutan bisa sedikit berbeda sampai saat itu." di atas daftar dan di bagian "Posisi kamu" setiap kali ada baris yang
`shownStreak`-nya lebih kecil dari `currentStreak` tersimpannya. "Posisi kamu" menampilkan placeholder selama memuat;
galat `NETWORK` memakai pesan koneksi, kode lain "Posisimu belum bisa ditampilkan.", keduanya dengan tombol "Coba lagi".
`GET /api/leaderboard/me` (hanya pemain terdaftar; tamu → `NOT_REGISTERED`) menjawab `{ rank: null }` untuk pemain
yang bersembunyi atau belum punya nickname. Selain itu `{ rank, shownStreak, totalReadings }`, dengan
`shownStreak = effectiveStreak(baris leaderboard, tanggal WIB dari now)` dan peringkat dari count aggregation:
`count(currentStreak > s) + count(currentStreak == s && totalReadings > t) + 1`, dengan `s = shownStreak` dan
`t = totalReadings` (pendekatan, cukup untuk tampilan). Kalau baris pemain sendiri masih menyimpan streak yang sudah
putus, baris itu ikut terhitung di suku pertama, jadi dikurangi 1. Baris pemain lain yang streak-nya putus tetap
dihitung dengan nilai tersimpannya sampai cron berjalan.

## 7. Pengenal suara

### 7.1 Alur

```
getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } })
  → AudioContext → AudioWorkletNode("capture")  (frame Float32, diteruskan tiap ~100 ms)
  → postMessage (transferable) → recognizer.worker.ts
       resample ke 16 kHz mono (kalau AudioContext belum 16 kHz): FIR windowed-sinc (Blackman, 64 tap di 48 kHz,
         cutoff 7,2 kHz), supaya frekuensi > 8 kHz tidak terlipat ke pita ucapan
       @tilawa/core: fbank → Zipformer (onnxruntime-web, WASM, numThreads = 1) → log-prob fonem per frame
       penghitung: pemotongan ucapan + pencocokan dengan fonem target
  → postMessage hit / segment / step-done / level {rms}   ← hanya pesan FromWorker yang keluar
```

Protokol pesan worker:

| Arah | Pesan |
|---|---|
| main → worker | `init {modelUrl, ortBase}`, `start {levelId, stepIndex, alreadyDone}`, `audio {pcm: Float32Array, sampleRate}`, `pause`, `stop` |
| worker → main | `progress {loaded, total}`, `ready`, `hit {stepId, count}`, `segment {stepId, segmentIndex}`, `step-done {stepId}`, `level {rms}` (untuk indikator mic), `error {code}` |

Saat `stop`, `pause` (Jeda), keluar halaman, atau tab disembunyikan: track mic dihentikan, AudioContext ditutup, dan
buffer di worker dikosongkan (`segmenter.reset()`, riwayat resampler, dan ucapan tertunda di `Counter`). Jeda mematikan mic; melanjutkan berarti `start` lagi dengan
`alreadyDone` = hitungan sejauh ini. Izin yang ditolak saat getUserMedia (`NotAllowedError`, `SecurityError`) membuat
state `denied`. Track yang berakhir sendiri **setelah** mic sempat menyala (mic dicabut, interupsi iOS, izin dicabut di
tengah level) membuat state `mic-lost`; pemain memulihkannya dengan `start` lagi (kalau izinnya memang dicabut,
`start` itu berakhir di `denied`). `pause` tidak mengubah `denied`/`mic-lost`, supaya halaman tetap menampilkan
sebabnya. Klien meminta mic dulu, baru mengirim `init` ke worker, jadi model tidak diunduh kalau izin ditolak. Worker
dibuat lazily saat Mulai pertama dan dipakai ulang, sehingga model dimuat sekali per halaman.

Ketahanan untuk layar game:

- `start` yang dipanggil saat `starting` (getUserMedia masih berjalan) tidak meminta mic lagi. Argumennya menggantikan
  argumen sebelumnya dan dipakai begitu mic menyala (yang terakhir menang), jadi ganti step di saat itu tidak hilang.
- Worker mengirim `progress` paling sering setiap 200 ms, ditambah satu pesan terakhir saat `loaded === total`, dan
  `level` paling sering setiap 100 ms. Jam disuntikkan lewat `deps.now` (bawaan `performance.now()`) agar bisa diuji.
- Antrean ucapan di `Counter` punya batas: paling banyak `maxQueuedUtterances` (3) ucapan menunggu di belakang ucapan
  yang sedang di-encode. Kalau penuh, ucapan menunggu yang tertua dibuang tanpa di-encode (tidak dihitung), dan audio
  di kedua sisinya tidak pernah digabung. Selama masih ada antrean, setiap ucapan hanya dicoba sendiri (satu encode);
  gabungan dicoba lagi begitu antrean kosong.
- `isModelCached(url)` (`model-cache.ts`) membuka Cache Storage `tilawa-model-v1` di perangkat dan memeriksa `match`,
  supaya halaman tahu perlu menampilkan dialog unduh model atau tidak. Hasilnya false kalau Cache Storage tidak ada.

### 7.2 Menghitung bacaan (desain awal, wajib di-spike dulu)

Ini bagian paling berisiko, jadi **langkah pertama implementasi adalah spike pengenal suara** sebelum membangun UI lengkap.

- **Dzikir pendek yang diulang:** potong aliran audio menjadi ucapan (VAD berbasis energi, jeda ≥ ~250 ms), lalu
  skor tiap ucapan dengan *forced alignment* terhadap fonem target, memakai `forcedLogLik` / `freeLogLik` dari
  `@tilawa/core` seperti projek hijaiyah: `skor = (forced − free) / jumlahToken`. Kalau skor ≥ ambang, hitungan bertambah.
  Kalau satu ucapan berisi beberapa pengulangan tanpa jeda, coba cocokkan dengan target yang diulang k kali (k = 1..3),
  lalu ambil k terbaik.
- **Bacaan panjang** (Ayat Kursi, al-Mu'awwidzat, sayyidul istighfar, doa): cocokkan penggalan secara berurutan.
  Hanya penggalan berikutnya yang dicari, sendiri atau bersama penggalan sesudahnya (dua penggalan dalam satu ucapan
  dihitung maju 2; dipilih yang skornya tertinggi). Pelajari juga *streaming tracker* bawaan `@tilawa/core` yang dibuat
  untuk mengikuti bacaan Qur'an.
- **Jeda di tengah bacaan** (desain akhir, `src/lib/speech/counter.ts`). Frasa panjang satu langkah (Lv3 tahlil 102
  fonem, Lv4 85, Lv8 131, Lv10 78, Lv11 97, Lv15 77, Lv20 102) biasanya dibaca dengan berhenti sejenak di koma, sehingga
  VAD memotongnya menjadi beberapa ucapan yang masing-masing gagal dicocokkan dengan frasa utuh. Karena itu:
  - `Segmenter` mengeluarkan `{ pcm, startMs, endMs }` (ms sejak awal aliran atau reset terakhir).
  - `Counter` mencoba ucapan sendiri dulu. Kalau gagal, ucapan itu digabung (PCM disambung) dengan ucapan sebelumnya
    yang belum cocok, mulai dari gabungan terpanjang, lalu dicoba lagi. Syaratnya: jarak antarucapan ≤ `maxJoinGapMs`
    (1,5 detik, diukur dari tepi ucapan yang sudah dipangkas), panjang gabungan ≤ batas step (lihat di bawah), dan paling
    banyak `maxPendingUtterances` (4) ucapan tertunda. Gabungan dipakai juga untuk k pengulangan dan pasangan penggalan.
  - Begitu ada yang cocok, semua ucapan tertunda dibuang, jadi audio yang sudah dihitung tidak pernah ikut dihitung lagi.
    Ucapan tertunda juga dibuang saat `setStep`, `pause`, dan `stop` (`counter.clearAudio()`); isinya hanya ada di
    memori worker.
  - Batas potong paksa per step = maks(`maxUtteranceMs` 8 detik, fonem satuan terpanjang × `msPerPhoneme` 150 ms).
    Satuan = frasa untuk step berulang, penggalan terpanjang untuk step bersegmen. Lv8 menjadi 19,65 detik, Lv3/Lv20
    15,3 detik. Worker memasang batas ini di `Segmenter` setiap `start`. Batas yang sama menjadi batas panjang gabungan.
    Potongan paksa yang tetap terjadi (bacaan sangat lambat) **tidak bisa** digabung lagi: potongan itu sudah sepanjang
    batas, jadi gabungan apa pun melewati batas. Bacaan yang lebih lambat dari 150 ms per fonem bisa tidak terhitung.
    Ini sengaja, supaya satu encode tidak terlalu panjang di HP.
  - `Counter` memproses ucapan satu per satu. Ucapan yang masih mengantre saat `setStep`/`pause`/`stop` dilewati
    tanpa di-encode.
  - Biaya: setiap percobaan gabungan = satu `encode` lagi. Bacaan tiga potong menghabiskan ±5 encode (3 sendiri + 2
    gabungan), bukan 3. Kalau HP tertinggal, antrean dibatasi `maxQueuedUtterances` dan gabungan ditunda sampai antrean
    kosong (lihat §7.1).
- Ambang, panjang jeda, dan `minMsPerRep` disetel dengan **rekaman uji yang disiapkan pemilik**, yang diambil dari
  rekaman dzikir yang sudah ada di YouTube.
  - Pemilik yang mengambil dan menaruh file audio di folder lokal `eval-audio/` (gitignore). Agen AI tidak mengunduh dari YouTube.
  - Setiap file disertai label di `eval-audio/labels.json`: `{ "file": "...", "levelId": 1, "stepId": "...", "count": 33 }`.
  - Rekaman hanya dipakai untuk evaluasi lokal dengan `onnxruntime-node`. Tidak boleh masuk repo, diunggah ulang, atau dibagikan.
  - Catatan: rekaman YouTube umumnya dibaca ustadz dengan tartil, kadang ada musik atau gema. Itu berbeda dengan pemain
    yang membaca biasa lewat mic HP. Kalau memungkinkan, tambahkan beberapa rekaman suara pemilik sendiri lewat HP.
- Target kualitas: bacaan yang benar dikenali ≥ 90%, dan bacaan lain atau obrolan salah dihitung ≤ 5%.
  **Pemilik memilih: kalau target tidak tercapai, targetnya diturunkan dan proyek tetap jalan.** Batas bawah yang masih
  boleh rilis (keputusan Claude): dikenali ≥ 75% dan salah hitung ≤ 10%. Hasil evaluasi per level dicatat di
  `docs/riset/evaluasi-pengenal-suara.md`.

### 7.3 Model dan file WASM

- Pustaka: paket npm **`@tilawa/core` versi 0.4.0, dikunci persis** (sumber: https://github.com/yazinsai/tilawa, folder
  `packages/core`). Hanya 0.4.x yang memuat kosakata 251 token model a0w, `KaldiFbank`, `ZipformerRunner`,
  `forcedLogLik`, dan `freeLogLik`. Versi 1.x/2.x memakai model dan inventori fonem lain (dan punya telemetri), jadi
  jangan dinaikkan tanpa mengganti model. Pemakaiannya ada di `src/lib/speech/scorer.ts`; ringkasan API dan cara
  membuat fonem ada di `docs/riset/evaluasi-pengenal-suara.md`.
- Model: https://github.com/yazinsai/tilawa/releases/download/zipformer-a0w-ep1-a0.5/zipformer_a0w_ep1_a05.int8.onnx
  (±66 MB, NPL-1.2).
- `scripts/download-model.mjs` mengunduh model itu ke `public/models/`. Script dijalankan di `predev` dan `prebuild`,
  dan dilewati kalau file sudah ada, kalau `NEXT_PUBLIC_MODEL_URL` terisi, atau kalau `VERCEL` terdefinisi (build Vercel tidak membawa model).
- Projek "hijaiyah" milik pemilik memakai pola yang sama (worker, ORT 1 thread, skor forced/free), tapi kodenya
  **tidak ada di mesin ini**. Kalau pemilik memberikannya, pakai sebagai acuan. Kalau tidak, bangun dari README Tilawa.
- `scripts/copy-ort.mjs` menyalin `ort-wasm*.wasm|mjs` dari `node_modules/onnxruntime-web/dist` ke `public/ort/` saat `postinstall`.
- `next.config.ts`: header `Cache-Control: public, max-age=31536000, immutable` untuk `/models/*` dan `/ort/*`.
  Nama file model menyertakan versi, jadi ganti model berarti ganti nama. Nama file `/ort/` tidak berversi, jadi
  `onnxruntime-web` (dan `onnxruntime-node`) dikunci persis di `package.json`; menaikkan versinya berarti mengganti
  path atau strategi cache `/ort/`.
- Di klien, `model-cache.ts` menyimpan model di Cache Storage (`tilawa-model-v1`) dan mengunduhnya dengan progress
  (stream reader). Setelah model baru tersimpan, entri lain di cache itu dihapus supaya tidak ada dua model ±66 MB. Unduhan pertama dimulai langsung saat Mulai ditekan, tanpa menampilkan ukuran; layar main
  menampilkan catatan sabar (`FirstLoadNotice`) sampai pengenal suara mendengarkan.
- **Tempat menyajikan model (diputuskan saat spike).** Setiap perangkat baru mengunduh 66 MB, sedangkan bandwidth
  Vercel Hobby terbatas (sekitar 100 GB/bulan, cek angka terbaru), atau kira-kira 1.500 pemain baru per bulan. Karena
  itu, model **tidak disajikan dari Vercel di produksi**. Urutan pilihan, semuanya tanpa kartu kredit:
  1. Langsung dari URL release GitHub Tilawa, **kalau** respons akhirnya mengirim header CORS yang mengizinkan `fetch`
     dari browser (cek di spike).
  2. Salinan di Hugging Face (repo model publik milik pemilik, gratis, mendukung CORS dan file besar), **kalau**
     lisensi NPL-1.2 mengizinkan redistribusi non-komersial. Sertakan file lisensi dan atribusi.
  3. Kalau keduanya tidak bisa: tetap di Vercel, pantau bandwidth, dan catat sebagai risiko ke pemilik.
  URL dipilih lewat `NEXT_PUBLIC_MODEL_URL`. Kalau kosong, default `/models/...` (untuk pengembangan lokal).
  Cloudflare R2 dan Firebase Storage tidak dipakai karena keduanya butuh kartu kredit.

### 7.4 Dukungan perangkat

Sebelum mengunduh model, cek konteks aman (`isSecureContext`, alasan `insecure`: buka lewat HTTPS atau localhost),
lalu dukungan WASM SIMD (paket `wasm-feature-detect`), `AudioWorklet`, dan `getUserMedia`.
Kalau ada yang tidak didukung, tampilkan pesan yang menyebut browser yang bisa dipakai (klien menyimpan alasannya di
`unsupportedReason`). Izin mic ditolak → tampilkan
cara mengizinkan ulang.

## 8. Tema saat runtime

- `<html data-theme="fajar|malam|arcade" data-variant="day|night">`. Token warna per tema ada di CSS (DESIGN-SYSTEM §3).
- Preferensi (`auto|fajar|malam|arcade`) disimpan di `localStorage["jariyah:theme"]`. Untuk pemain terdaftar, nilai
  di `users.theme` menang saat login, lalu disalin ke localStorage. Kodenya di `src/lib/theme/use-account-theme.ts`,
  dibagi dua supaya halaman tanpa data pemain (beranda) tidak memuat Firestore:
  - `useApplyAccountTheme(player)` menerapkan tema akun sekali per uid per sesi. Sesi sebuah akun berakhir saat uid
    di tab itu berganti darinya (keluar atau hapus akun), jadi masuk lagi ke akun yang sama menerapkan temanya sekali
    lagi. Hook ini menerima `PlayerView` dari
    pemanggil dan tidak membuka listener sendiri. Dipasang di komponen yang sudah memanggil `usePlayer`: peta level
    (`/main`), layar main (`/main/[levelId]`), `/profil`, dan `/leaderboard`. Pilihan lokal tamu tidak pernah ditimpa. Uid yang
    tadinya tamu lalu menautkan akun juga tidak ditimpa dan tidak disimpan ulang di sini.
  - `useSaveAccountTheme()` dipakai `ThemePicker` (hanya `useAuth` + `apiPost`). Setelah `setPref`, pilihan pemain
    terdaftar dikirim ke `POST /api/profile/settings` dengan jeda sekitar 500 ms (pilihan terakhir yang dikirim; yang
    masih menunggu dikirim saat komponen dilepas). Galat diabaikan, karena pilihan lokal tetap berlaku.
  - Saat tamu menautkan akun (uid sama), alur akun (`account.ts`) menyimpan tema lokalnya ke akun satu kali, karena
    dokumen akun baru masih berisi default.
- Script inline kecil di `<head>` membaca localStorage dan jam lokal lalu men-set atribut sebelum halaman tampil,
  supaya tidak berkedip.
- Resolusi: `resolveTheme(pref, localDate)`. Siang = 04.30–17.59 waktu lokal HP. `auto` → siang `fajar`, malam `malam`.
  `arcade` → varian `day`/`night` sesuai jam. `fajar`/`malam` tidak berubah. Dicek ulang setiap 60 detik.

## 9. Keamanan

- Service account hanya ada di env server (`FIREBASE_ADMIN_*`). Tidak pernah memakai prefix `NEXT_PUBLIC_`.
- `src/lib/firebase/admin.ts` diawali `import "server-only"`.
- Semua input API divalidasi skema (misalnya `zod`).
- Firebase Auth: tambahkan host produksi Vercel yang persis (misalnya `dzikir-game.vercel.app`) ke *Authorized domains*;
  daftar itu tidak menerima wildcard, dan `vercel.app` saja tidak boleh ditambahkan. Aktifkan *email enumeration protection*.
- Batas trial, level terbuka, cooldown, dan durasi wajar semuanya dicek di server.
- Kecurangan tetap mungkin, misalnya klien palsu yang menunggu cukup lama lalu memanggil `complete`. Ini diterima
  sebagai batas wajar karena audio memang tidak boleh dikirim untuk diverifikasi. Tulis hal ini di halaman Tentang.

## 10. Pengujian

| Lapis | Alat | Yang dites |
|---|---|---|
| Logika murni | Vitest | `nextStreak`, `toWibDate`, `canChange`, `validateNickname`, `mergeProgress`, `isUnlocked`, `validateRunDuration`, `resolveTheme`, integritas `levels.ts` |
| Security Rules | `@firebase/rules-unit-testing` + emulator | klien tidak bisa menulis; hanya bisa membaca user sendiri |
| Route Handlers | Vitest + emulator Auth & Firestore (`firebase emulators:exec`) | trial limit, level terkunci, TOO_FAST, cooldown, nickname unik, register, merge, cron |
| Komponen | Testing Library | tombol cooldown, kartu funfact, pemilih tema |
| Pengenal suara | script evaluasi lokal (`onnxruntime-node`) | akurasi per level dengan rekaman uji lokal |
| Manual | daftar cek PRD §7 | HP Android (Chrome) dan iPhone (Safari) asli |

Logika baru ditulis dengan TDD: tes dulu, lalu implementasi.

## 11. Risiko terbuka

1. Akurasi menghitung pengulangan cepat tanpa jeda (§7.2). Mitigasinya spike dulu.
2. Penyajian model 66 MB di Vercel (§7.3).
3. Unduhan 66 MB sebelum level 1 bisa membuat tamu batal main. Mitigasinya catatan sabar dengan garis progres dan
   cache, sehingga hanya kali pertama yang lama. Ukurannya sengaja tidak ditampilkan (keputusan pemilik), jadi pemain
   dengan kuota data terbatas tidak diberi tahu sebelumnya.
4. Batas baca/tulis Spark (50 ribu baca, 20 ribu tulis per hari). Halaman leaderboard dibaca dengan `limit 50` dan
   di-cache sebentar di klien.
