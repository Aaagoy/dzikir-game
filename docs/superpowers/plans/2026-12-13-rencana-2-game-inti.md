# Rencana 2: Game Inti — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tamu bisa memainkan Lv 1–3 dari beranda sampai kartu funfact, dengan streak WIB yang dihitung server, di
keempat pilihan tema. Level 4 ke atas ditolak server untuk tamu.

**Architecture:** Logika bisnis berupa fungsi murni di `src/lib/game/` dan `src/lib/time/` (TDD, waktu disuntikkan).
Server = Route Handler Next.js (runtime Node.js) + `firebase-admin`, diuji di emulator Auth + Firestore. Klien login
anonim otomatis, membaca `users/{uid}` miliknya lewat Firestore SDK (hanya baca), dan menulis lewat `/api/*`. Layar
main digerakkan reducer murni (`play-machine`) yang menerima kejadian `engine-client` dari Rencana 1.

**Tech Stack:** Next.js 16 (App Router) + TypeScript strict, Tailwind CSS 4, Vitest 5, `firebase` (klien),
`firebase-admin`, `firebase-tools` + `@firebase/rules-unit-testing` (emulator), `zod`, `server-only`, `motion`,
`lucide-react`, `@testing-library/react`.

**Spec:** `docs/superpowers/specs/2026-12-12-game-dzikir-design.md` (+ `docs/PRD.md` §4.1–4.3, 4.5, 4.8, 4.9, 6;
`docs/ARCHITECTURE.md` §1, §3–6.2, §6.5, §8–10; `docs/DESIGN-SYSTEM.md` seluruhnya). Baca juga `AGENTS.md`.

## Global Constraints

- **Git:** kerja di branch `rencana-2-game-inti` (dibuat dari `rencana-1-fondasi-pengenal-suara`). Checkpoint setiap
  task = `git add` file task itu lalu `git commit` dengan **pesan berbahasa Indonesia, tanpa Co-Authored-By atau
  atribusi AI**. Jangan push, jangan merge.
- **Audio tidak boleh keluar dari perangkat.** Tidak ada request, log, atau penyimpanan yang membawa audio, fitur audio,
  transkrip, atau skor. API hanya menerima `levelId` dan `runId`.
- **Klien tidak menulis ke Firestore.** Rules menolak semua tulis dari klien. Klien hanya boleh membaca `users/{uid}`
  miliknya dan `leaderboard/*`.
- **Server yang memutuskan:** batas trial (`TRIAL_MAX_LEVEL = 3`), level terbuka, durasi wajar (`Σ unit × minMsPerRep`,
  maks 3 jam), dan streak (tanggal WIB dari jam server).
- Bentuk error API: `{ "error": { "code", "message", "availableAt"? } }`. Kode Rencana 2: `UNAUTHENTICATED` (401),
  `INVALID_REQUEST` (400), `TRIAL_LIMIT` (403), `LEVEL_LOCKED` (403), `RUN_NOT_FOUND` (404), `TOO_FAST` (422),
  `INTERNAL` (500). `INVALID_REQUEST` dan `INTERNAL` baru: tambahkan ke ARCHITECTURE §6.
- Route Handler: runtime Node.js bawaan (jangan menulis `export const runtime`, karena Next 16 dengan `cacheComponents` menolaknya), input divalidasi `zod`, `src/lib/firebase/admin.ts` diawali
  `import "server-only"`.
- Emulator: project id **`demo-jariyah`** (awalan `demo-` = tanpa kredensial asli), auth 9099, firestore 8085, UI 4000.
- **Warna hanya lewat token tema** (DESIGN-SYSTEM §3). Komponen tidak memakai hex dan tidak memakai palet Tailwind
  (`zinc-*`, `emerald-*`, dst.). Nilai token disalin persis dari DESIGN-SYSTEM §3 dan §5.
- Font: Plus Jakarta Sans (UI), Scheherazade New (lafal Arab, `lang="ar" dir="rtl"`, tinggi baris 1,6),
  Silkscreen (judul/HUD tema Arcade saja). Lafal Arab di layar main 44 px, di kartu 36 px.
- Area sentuh minimal 44×44 px. Fokus keyboard `--focus-ring` 2 px offset 2 px. Hormati `prefers-reduced-motion`.
- **Tidak ada efek suara selama mic menyala.** Getar 15 ms per bacaan (`navigator.vibrate`, kalau ada).
- Teks keagamaan hanya dari `src/content/levels.ts` (yang bersumber dari file riset). Jangan menulis faedah baru.
- Kode dan komentar bahasa Inggris, teks pemain bahasa Indonesia.
- Task selesai hanya kalau `npm run lint`, `npm test`, `npm run build` lulus, ditambah `npm run test:emu` sejak Task 2.

## Review Focus

1. **Tamu baru yang dokumen `users/{uid}`-nya belum ada** membuka peta → Lv 1 terbuka, streak 0, tanpa galat; dokumen
   dibuat server saat `POST /api/runs` pertama. (Task 3: tes "creates the user doc lazily"; Task 6: tes `toPlayerView(undefined)`.)
2. **Tamu memanggil API untuk Lv 4, atau level yang belum terbuka, langsung tanpa UI** → `TRIAL_LIMIT` / `LEVEL_LOCKED`,
   tidak ada `activeRun` baru. (Task 3.)
3. **`complete` dipanggil dua kali, terlambat lebih dari 3 jam, atau dengan `runId` lama setelah run baru dimulai** →
   complete kedua dengan runId yang sama mengembalikan hasil yang sama tanpa menghitung dua kali (`lastCompletedRun`,
   ruling R8); terlambat > 3 jam atau `runId` lama → `RUN_NOT_FOUND`. Total bacaan dan streak tidak bertambah dua kali.
   (Task 3, perbaikan review akhir.)
4. **Main lewat tengah malam WIB / jam HP diubah** → streak dihitung dari jam server: selesai 23.59 WIB lalu 00.01 WIB
   = +1, jam HP tidak berpengaruh. (Task 1: tes batas tengah malam UTC+7; Task 3: `now` disuntikkan.)
5. **Kejadian `hit` terlambat dari langkah sebelumnya tiba setelah layar pindah langkah** → diabaikan, hitungan langkah
   baru tidak melonjak. (Task 6: tes reducer "ignores events of another stepId".)

---

## Struktur file (Rencana 2)

```
src/lib/time/wib.ts (+test)              toWibDate, addDays
src/lib/game/streak.ts (+test)           Streak, nextStreak, displayStreak, streakAtRisk
src/lib/game/unlock.ts (+test)           canStartLevel, isUnlocked, TRIAL_MAX_LEVEL
src/lib/game/run-validation.ts (+test)   minRunMs, validateRunDuration
src/lib/game/player.ts (+test)           PlayerView, toPlayerView (dokumen user -> tampilan)
src/lib/game/play-machine.ts (+test)     reducer layar main
src/lib/firebase/admin.ts                firebase-admin (server-only)
src/lib/firebase/client.ts               SDK klien + emulator
src/lib/firebase/auth-provider.tsx       login anonim otomatis, useAuth()
src/lib/firebase/use-player.ts           onSnapshot users/{uid} -> PlayerView
src/lib/api/errors.ts, auth.ts, client.ts
src/lib/api/user-doc.ts                  tipe UserDoc + newUserDoc (server)
src/app/api/runs/route.ts (+emu test)
src/app/api/runs/[runId]/complete/route.ts (+emu test)
firestore.rules (+ tests/rules.emu.test.ts), firestore.indexes.json, firebase.json, .env.example
src/lib/theme/resolve.ts (+test), boot-script.ts (+test), theme-provider.tsx
src/app/globals.css                      token tema
src/components/ui/*                      Button, Card, Toast
src/components/game/*                    HUD, StreakBadge, Counter, MicIndicator, DzikirDisplay, ProgressTrack,
                                         Character, FinishMarker, SkyDecor, FunfactCard, TrialGate,
                                         ModelDownloadDialog, LevelMap, LevelNode, ThemePicker
src/app/page.tsx, main/page.tsx, main/[levelId]/page.tsx (+ play-screen.tsx), daftar/page.tsx
```

---

### Task 1: Logika murni waktu, streak, level terbuka, dan durasi

**Files:**
- Create: `src/lib/time/wib.ts`, `src/lib/game/streak.ts`, `src/lib/game/unlock.ts`, `src/lib/game/run-validation.ts`, dan tes masing-masing (`*.test.ts` di folder yang sama).

**Interfaces:**
- Consumes: `LEVELS`, `getLevel(id)`, `Level`, `LevelStep` dari `src/content/`.
- Produces:
  - `toWibDate(date: Date): string` ("YYYY-MM-DD", `Intl.DateTimeFormat` zona `Asia/Jakarta`); `addDays(ymd: string, n: number): string`.
  - `type Streak = { current: number; best: number; lastActiveDate: string | null; since: string | null }`; `EMPTY_STREAK: Streak`.
  - `nextStreak(prev: Streak, today: string): Streak` (ARCHITECTURE §6.5).
  - `displayStreak(s: Streak, today: string): number` → `s.current` kalau `lastActiveDate` = hari ini atau kemarin, selain itu 0.
  - `streakAtRisk(s: Streak, today: string): boolean` → `lastActiveDate === kemarin && current > 0`.
  - `TRIAL_MAX_LEVEL = 3`; `type StartCheck = "ok" | "TRIAL_LIMIT" | "LEVEL_LOCKED" | "NOT_FOUND"`.
  - `isUnlocked(levelId: number, completedIds: readonly number[]): boolean` (Lv 1 selalu; Lv N kalau N−1 ada di daftar).
  - `canStartLevel(levelId: number, completedIds: readonly number[], isGuest: boolean): StartCheck`. Urutan cek: level tidak ada → `NOT_FOUND`; tamu & `levelId > 3` → `TRIAL_LIMIT`; belum terbuka → `LEVEL_LOCKED`.
  - `MAX_RUN_MS = 3 * 60 * 60 * 1000`; `minRunMs(level: Level): number` = Σ step (`segments ? segments.length : repeat`) × `minMsPerRep`.
  - `validateRunDuration(level: Level, startedAt: Date, now: Date): "ok" | "TOO_FAST" | "EXPIRED"`.

- [ ] **Step 1: Tulis tes yang gagal.** Minimal:
  - `toWibDate(new Date("2026-12-12T16:59:59Z")) === "2026-12-12"` dan `toWibDate(new Date("2026-12-12T17:00:00Z")) === "2026-12-13"`.
  - `addDays("2026-12-31", 1) === "2027-01-01"`, `addDays("2027-03-01", -1) === "2027-02-28"`.
  - `nextStreak`:
    - `EMPTY_STREAK` + hari ini → `{current:1,best:1,since:today,lastActiveDate:today}`.
    - Hari yang sama → objek sama nilainya.
    - Kemarin dengan current 4 → 5, `since` tetap.
    - Lusa → current 1, `since = today`, `best` tetap 4.
  - `displayStreak` → 0 kalau terakhir aktif 2 hari lalu. `streakAtRisk` → true kalau terakhir aktif kemarin.
  - `canStartLevel`:
    - `(1, [], true) === "ok"`, `(4, [1,2,3], true) === "TRIAL_LIMIT"`, `(4, [1,2,3], false) === "ok"`.
    - `(3, [1], true) === "LEVEL_LOCKED"`, `(21, [], false) === "NOT_FOUND"`, `(0, [], false) === "NOT_FOUND"`.
  - `minRunMs(getLevel(1))` = 33 × `minMsPerRep` Lv 1. `minRunMs(getLevel(5))` = 10 × 1500.
  - `validateRunDuration`: tepat `minRunMs` → `"ok"`; 1 ms kurang → `"TOO_FAST"`; `MAX_RUN_MS + 1` → `"EXPIRED"`.
- [ ] **Step 2:** `npx vitest run src/lib/time src/lib/game`. Hasil yang diharapkan: FAIL (modul belum ada).
- [ ] **Step 3: Implementasikan keempat modul.** Tanpa `new Date()` di dalam fungsi.
- [ ] **Step 4:** tes lulus, lalu `npm run lint` dan `npm test`.
- [ ] **Step 5: Checkpoint.** Pesan commit: `fitur: logika murni tanggal WIB, streak, level terbuka, dan durasi wajar`.

### Task 2: Infrastruktur Firebase dan Security Rules

**Files:**
- Create: `firebase.json`, `firestore.rules`, `firestore.indexes.json`, `.env.example`, `src/lib/firebase/admin.ts`,
  `src/lib/firebase/client.ts`, `tests/rules.emu.test.ts`, `tests/emu-helpers.ts`, `tests/empty-module.ts`.
- Modify: `package.json`, `vitest.config.ts`, `.gitignore` (tambah `firebase-debug.log`, `firestore-debug.log`, `ui-debug.log`), `docs/SETUP.md` §6.

**Interfaces:**
- Produces:
  - `getAdmin(): { auth: Auth; db: Firestore }` dari `src/lib/firebase/admin.ts`.
    - Kalau `FIRESTORE_EMULATOR_HOST` terisi: `initializeApp({ projectId: process.env.GCLOUD_PROJECT ?? "demo-jariyah" })`.
    - Selain itu: kredensial dari `FIREBASE_ADMIN_PROJECT_ID` / `_CLIENT_EMAIL` / `_PRIVATE_KEY`, dengan `\n` diubah jadi baris baru.
    - Pakai `getApps()` supaya tidak inisialisasi dua kali.
  - `getFirebase(): { app; auth; db }` dari `src/lib/firebase/client.ts`, lazy, hanya di browser.
    - Kalau `NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true"`: `connectAuthEmulator("http://127.0.0.1:9099")` dan `connectFirestoreEmulator("127.0.0.1", 8085)`.
    - Kalau env konfigurasi kosong di mode emulator, default `projectId "demo-jariyah"`, `apiKey "demo-key"`, `authDomain "demo-jariyah.firebaseapp.com"`.
  - `tests/emu-helpers.ts`:
    - `signUpGuest(): Promise<{ uid; idToken }>` dan `signUpEmail(email: string): Promise<{ uid; idToken }>`, lewat REST emulator `POST http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`.
    - `clearFirestore()`: `DELETE http://127.0.0.1:8085/emulator/v1/projects/demo-jariyah/databases/(default)/documents`.
- npm scripts:
  - `"emulators": "firebase emulators:start --project demo-jariyah"`.
  - `"test:emu": "firebase emulators:exec --project demo-jariyah --only auth,firestore \"vitest run --project emu\""`.
- Vitest: project ketiga `emu` (environment node, `include: ["tests/**/*.emu.test.ts", "src/**/*.emu.test.ts"]`, `fileParallelism: false`, alias `server-only` → `tests/empty-module.ts`). Project `unit` mengecualikan `**/*.emu.test.ts`.

- [ ] **Step 1: Pasang dependensi.**
  - `npm install firebase firebase-admin zod server-only`.
  - `npm install -D firebase-tools @firebase/rules-unit-testing`.
  - Pastikan `java -version` ≥ 21. Kalau `PATH` belum memuat JDK 21, set `JAVA_HOME` ke folder Microsoft OpenJDK 21 di `C:\Program Files\Microsoft\` untuk perintah tes.
- [ ] **Step 2: Tulis `firebase.json`, `firestore.rules`, dan `firestore.indexes.json`.**
  - Rules persis ARCHITECTURE §5.4, dengan `rules_version = '2'` dan `request.auth != null` di cek `users`.
  - Index sesuai §5.3: `currentStreak desc, totalReadings desc, streakSince asc` dan `currentStreak asc, lastActiveDate asc`.
- [ ] **Step 3: Tulis tes rules yang gagal** (`tests/rules.emu.test.ts`, `@firebase/rules-unit-testing`, `initializeTestEnvironment({ projectId: "demo-jariyah", firestore: { rules } })`):
  - `"owner can read own user doc"`.
  - `"cannot read another user doc"`.
  - `"owner cannot write own user doc"` (set/update/delete).
  - `"anyone can read leaderboard"`.
  - `"nobody can write leaderboard"`.
  - `"nicknames and mergeTickets are unreadable"`.
  - `"unauthenticated cannot read users"`.
- [ ] **Step 4:** `npm run test:emu`. Hasil yang diharapkan: semua tes rules lulus. Tes harus gagal kalau rules diganti `allow write: if true` (cek sekali secara manual, lalu kembalikan).
- [ ] **Step 5: Tulis `admin.ts`, `client.ts`, `.env.example`, dan `tests/emu-helpers.ts`.**
  - `.env.example` berisi daftar SETUP §4 tanpa nilai.
  - Perbarui SETUP §6: nama skrip, Java 21, `demo-jariyah`.
- [ ] **Step 6:** `npm run lint`, `npm test`, `npm run test:emu`, dan `npm run build` lulus.
- [ ] **Step 7: Checkpoint.** Pesan commit: `fitur: konfigurasi Firebase, emulator, dan Security Rules beserta tesnya`.

### Task 3: API mulai dan selesaikan level

**Files:**
- Create: `src/lib/api/errors.ts`, `src/lib/api/auth.ts`, `src/lib/api/user-doc.ts`, `src/app/api/runs/route.ts`,
  `src/app/api/runs/[runId]/complete/route.ts`, `src/app/api/runs/runs.emu.test.ts`.
- Modify: `docs/ARCHITECTURE.md` §6 (kode error baru, bentuk respons).

**Interfaces:**
- Consumes: Task 1 (`canStartLevel`, `validateRunDuration`, `nextStreak`, `toWibDate`, `isUnlocked`), Task 2 (`getAdmin`, helper emulator), `getLevel`, `levelTotalReadings`.
- Produces:
  - `type ApiErrorCode = "UNAUTHENTICATED" | "INVALID_REQUEST" | "TRIAL_LIMIT" | "LEVEL_LOCKED" | "RUN_NOT_FOUND" | "TOO_FAST" | "INTERNAL"`.
  - `apiError(code: ApiErrorCode, message: string, extra?: { availableAt?: string }): Response`. Status sesuai Global Constraints, pesan dalam bahasa Indonesia.
  - `verifyRequest(req: Request): Promise<{ uid: string; isGuest: boolean } | null>`. Tamu = `decoded.firebase.sign_in_provider === "anonymous"`.
  - `type UserDoc` = field ARCHITECTURE §5.1. Timestamp memakai `Timestamp` admin, `levels` dikunci string id level.
  - `newUserDoc(isGuest: boolean, now: Date): UserDoc`.
  - `POST /api/runs`: body `{ levelId: number }`, respons `200 { runId: string }`.
  - `POST /api/runs/{runId}/complete`: tanpa body, respons `200 { streak: Streak; totalReadings: number; nextLevelUnlocked: boolean }`.
  - Kedua handler mengekspor fungsi inti yang menerima `now: Date` (misalnya `startRun(req, now)` dan `completeRun(req, runId, now)`). `POST` memanggilnya dengan `new Date()`, supaya tes bisa menyuntikkan waktu.

- [ ] **Step 1: Tulis tes emulator yang gagal** (`runs.emu.test.ts`, panggil fungsi inti langsung dengan `Request` buatan dan header `Authorization: Bearer <idToken>`; `clearFirestore()` di `beforeEach`):
  - `"rejects missing or bad token with 401 UNAUTHENTICATED"`.
  - `"rejects levelId that is not an integer 1..20 with 400 INVALID_REQUEST"`.
  - `"creates the user doc lazily on first run"`: dokumen tamu ada dengan `isAnonymous: true`, `streak` = `EMPTY_STREAK`, `activeRun.levelId === 1`.
  - `"guest gets TRIAL_LIMIT for level 4"`: setelah Lv 1–3 diisi langsung lewat admin, `activeRun` tetap null.
  - `"LEVEL_LOCKED for level 2 when level 1 not completed"`.
  - `"email user can start level 4 after 1-3"`.
  - `"complete before minRunMs gives 422 TOO_FAST and keeps activeRun"`.
  - `"complete updates levels, totalReadings, streak and clears activeRun"`, dengan `now = startedAt + minRunMs`:
    - `totalReadings === levelTotalReadings(level)`;
    - `levels["1"].timesCompleted === 1`;
    - `streak.current === 1`;
    - `nextLevelUnlocked === true`.
  - `"second complete with same runId gives RUN_NOT_FOUND and counts once"`.
  - `"complete after 3 hours gives RUN_NOT_FOUND"`.
  - `"streak increases across WIB midnight"`: selesai pada `2026-12-12T16:59:00Z`, lalu run baru selesai pada `2026-12-12T17:01:00Z`, maka `current === 2`.
  - `"guest completing level 3 gets nextLevelUnlocked false"`.
  - `"registered user with nickname gets a leaderboard doc on complete"`: seed `nickname`, `isAnonymous:false`, `hideFromLeaderboard:false`. Hasilnya `leaderboard/{uid}.currentStreak === 1`.
  - `"guest never gets a leaderboard doc"`.
- [ ] **Step 2:** `npm run test:emu`. Hasil yang diharapkan: FAIL.
- [ ] **Step 3: Implementasikan `errors.ts`, `auth.ts`, `user-doc.ts`, dan kedua handler.**
  - Semua baca-tulis memakai `db.runTransaction`.
  - `startedAt` disimpan sebagai `Timestamp.fromDate(now)`.
  - `runId = crypto.randomUUID()`.
  - Run baru menimpa `activeRun` lama.
  - Galat tak terduga → `INTERNAL`, tanpa membocorkan detail.
- [ ] **Step 4:** `npm run test:emu` lulus, lalu `npm run lint`, `npm test`, dan `npm run build`.
- [ ] **Step 5:** Perbarui ARCHITECTURE §6 (kode `INVALID_REQUEST`, `INTERNAL`, dan bentuk respons kedua endpoint).
- [ ] **Step 6: Checkpoint.** Pesan commit: `fitur: API mulai dan selesaikan level dengan batas trial, level terkunci, durasi wajar, dan streak WIB`.

### Task 4: Pengerasan pengenal suara untuk layar game

Menutup "Catatan untuk Rencana 2" di `docs/riset/evaluasi-pengenal-suara.md`.

**Files:**
- Modify: `src/lib/speech/engine-client.ts` (+test), `src/lib/speech/counter.ts` (+test), `src/lib/speech/config.ts`,
  `src/lib/speech/model-cache.ts` (+test), `src/workers/recognizer.worker.ts` (+test), `src/app/dev/recognizer/recognizer-debug.tsx`,
  `docs/ARCHITECTURE.md` §7.1, `docs/riset/evaluasi-pengenal-suara.md` (tandai catatan yang sudah ditangani).

**Interfaces:**
- Produces:
  - `MicState` mendapat `"mic-lost"`: track berakhir sendiri **setelah** mic sempat menyala (`RecorderEndReason "track-ended"`). Izin yang ditolak saat `getUserMedia` tetap `"denied"`. `start()` dari `"mic-lost"` diizinkan.
  - `start()` yang dipanggil saat `starting === true` tidak lagi diabaikan. Argumennya disimpan sebagai yang terbaru dan dipakai begitu mic menyala (yang terakhir menang).
  - Worker mengirim `progress` paling sering setiap 200 ms, ditambah satu pesan terakhir saat `loaded === total`. `level` paling sering setiap 100 ms.
  - `RECOGNIZER_CONFIG.maxQueuedUtterances = 3`. Counter membuang ucapan antrean tertua yang belum diproses saat antrean penuh, dan hanya mencoba gabungan ucapan kalau antrean kosong.
  - `isModelCached(url: string): Promise<boolean>` di `model-cache.ts` (`caches.open(MODEL_CACHE_NAME)` → `match`). Mengembalikan false kalau Cache Storage tidak ada.

- [ ] **Step 1: Tulis tes yang gagal:**
  - engine-client: `"track ended after listening gives mic-lost"`; `"permission error on getUserMedia stays denied"`; `"start during starting applies the latest args once listening"`.
  - worker: `"progress is throttled to 200ms with a final message"` (jam disuntikkan lewat deps); `"level messages at most every 100ms"`.
  - counter: `"drops the oldest queued utterance when the queue is full"`; `"does not try joins while utterances are queued"`.
  - model-cache: `"isModelCached true after getModel, false before"`.
- [ ] **Step 2:** `npx vitest run src/lib/speech src/workers`. Hasil yang diharapkan: tes baru FAIL.
- [ ] **Step 3: Implementasikan.** Halaman debug menampilkan label "Mikrofon terputus" untuk `mic-lost`, dengan teks pulihan "Sambungkan lagi mikrofon, lalu tekan Mulai."
- [ ] **Step 4:** semua tes lulus (termasuk tes privasi kunci FromWorker), lalu lint dan build.
- [ ] **Step 5:** Perbarui ARCHITECTURE §7.1 dan catatan evaluasi.
- [ ] **Step 6: Checkpoint.** Pesan commit: `perbaikan: pengenal suara siap untuk layar game (mic terputus, start tertunda, throttle, antrean ucapan)`.

### Task 5: Sistem tema

**Files:**
- Create: `src/lib/theme/resolve.ts` (+test), `src/lib/theme/boot-script.ts` (+test), `src/lib/theme/theme-provider.tsx`,
  `src/components/game/theme-picker.tsx` (+ `theme-picker.dom.test.tsx`).
- Modify: `src/app/globals.css`, `src/app/layout.tsx`, `src/app/dev/recognizer/recognizer-debug.tsx` (pindah ke token),
  `package.json` (`motion`, `lucide-react`, `@testing-library/react`, `@testing-library/user-event`).

**Interfaces:**
- Produces:
  - `type ThemePref = "auto" | "fajar" | "malam" | "arcade"`; `type ResolvedTheme = { theme: "fajar" | "malam" | "arcade"; variant: "day" | "night" }`.
  - `THEME_STORAGE_KEY = "jariyah:theme"`; `isDaytime(local: Date): boolean` (menit lokal 270–1079 = 04.30–17.59).
  - `resolveTheme(pref: ThemePref, local: Date): ResolvedTheme`:
    - `auto` → siang `fajar/day`, malam `malam/night`;
    - `arcade` → varian menurut jam;
    - `fajar` → `day`, `malam` → `night`.
  - `THEME_BOOT_SCRIPT: string`. Script inline di `<head>` (dirender lewat `<script dangerouslySetInnerHTML>` di layout) yang membaca localStorage dan jam lokal lalu men-set `data-theme`/`data-variant` di `<html>`. Nilai tak dikenal atau localStorage galat → `auto`.
  - `ThemeProvider` + `useTheme(): { pref: ThemePref; resolved: ResolvedTheme; setPref(p: ThemePref): void }`. `setPref` menyimpan ke localStorage dan memperbarui atribut. Resolusi diulang setiap 60 detik.
  - `<ThemePicker />`: 4 pilihan (Otomatis, Langit Fajar, Malam Berbintang, Arcade Pixel) berupa radio group dengan pratinjau mini (warna langit + surface dari token tema itu).
  - Utilitas Tailwind dari `@theme inline`:
    - warna: `bg-surface`, `border-surface-border`, `text-ink`, `text-ink-muted`, `bg-accent`, `text-on-accent`, `bg-track`, `bg-track-fill`, `text-success`, `text-danger`, `outline-focus-ring`, `from-sky-top`/`via-sky-mid`/`to-sky-bottom`, `bg-ground`;
    - bentuk: `rounded-card`, `rounded-control`, `shadow-card`;
    - font: `font-sans` (Plus Jakarta Sans), `font-arabic` (Scheherazade New), `font-pixel` (Silkscreen).
    - `--border-width` dipakai lewat `border-(length:--border-width)`.

- [ ] **Step 1: Tulis tes yang gagal.**
  - `resolveTheme`:
    - `auto` 04.29 → `malam/night`, `auto` 04.30 → `fajar/day`, `auto` 17.59 → `fajar/day`, `auto` 18.00 → `malam/night`;
    - `arcade` 12.00 → `arcade/day`, `arcade` 23.00 → `arcade/night`;
    - `fajar` 23.00 → `fajar/day`.
  - Boot script: jalankan `new Function("document","localStorage","Date", THEME_BOOT_SCRIPT)` dengan objek tiruan untuk 6 kombinasi pref × jam di atas. Atributnya harus sama dengan `resolveTheme`. `localStorage.getItem` yang melempar → hasil sama dengan `auto`.
  - ThemePicker (dom): memilih "Arcade Pixel" memanggil `setPref("arcade")` dan menandai radio itu `aria-checked`.
- [ ] **Step 2:** tes gagal.
- [ ] **Step 3: Implementasikan.**
  - Token di `globals.css` memakai selector `:root[data-theme="fajar"]`, `[data-theme="malam"]`, `[data-theme="arcade"][data-variant="day"]`, `[data-theme="arcade"][data-variant="night"]`, dengan nilai persis DESIGN-SYSTEM §3 dan §5. Default (tanpa atribut) = Fajar.
  - Warna latar `body` adalah gradien langit, dengan transisi warna 1.200 ms (150 ms kalau reduced motion).
  - Font Arial bawaan template dibuang.
  - Layout: `lang="id"`, metadata judul "Jariyah: dzikir dengan suara", font lewat `next/font/google`, `suppressHydrationWarning` di `<html>`.
  - Halaman debug memakai token dan tidak lagi memakai palet zinc/emerald/amber.
- [ ] **Step 4:** tes lulus. Cek visual 4 tema di `/dev/recognizer` dengan `localStorage["jariyah:theme"]` diganti. Kontras teks harus memenuhi DESIGN-SYSTEM §3.
- [ ] **Step 5:** lint, test, test:emu, build.
- [ ] **Step 6: Checkpoint.** Pesan commit: `fitur: sistem tema (token, resolusi Otomatis, script anti-kedip, pemilih tema)`.

### Task 6: Lapisan data klien dan mesin layar main

**Files:**
- Create: `src/lib/firebase/auth-provider.tsx`, `src/lib/firebase/use-player.ts`, `src/lib/api/client.ts`,
  `src/lib/game/player.ts` (+test), `src/lib/game/play-machine.ts` (+test).

**Interfaces:**
- Consumes: `getFirebase()` (Task 2), `Streak`, `EMPTY_STREAK`, `displayStreak` (Task 1), `MicState`/`FromWorker` (Task 4), `Level`.
- Produces:
  - `AuthProvider` dan `useAuth(): { uid: string | null; isGuest: boolean; ready: boolean; getIdToken(): Promise<string> }`. Kalau tidak ada user, langsung `signInAnonymously` tanpa UI.
  - `type ApiResult<T> = { ok: true; data: T } | { ok: false; error: { code: string; message: string; availableAt?: string } }`.
  - `apiPost<T>(path: string, body: unknown, idToken: string): Promise<ApiResult<T>>`. Galat jaringan → `{ ok:false, error:{ code:"NETWORK", message:"Tidak ada koneksi. Coba lagi." } }`.
  - `type PlayerView = { completedIds: number[]; streak: Streak; totalReadings: number; isGuest: boolean }`.
  - `toPlayerView(doc: Record<string, unknown> | undefined, isGuest: boolean): PlayerView`. Dokumen tidak ada → kosong.
  - `usePlayer(): { player: PlayerView | null; loading: boolean }` (`onSnapshot` dokumen `users/{uid}`).
  - Reducer layar main `playReducer(state: PlayState, event: PlayEvent): PlayState`, dengan `initialPlayState(level: Level): PlayState`:
    - `PlayState = { phase: "ready" | "starting" | "playing" | "paused" | "finishing" | "done" | "blocked" | "failed"; stepIndex: number; done: number; runId: string | null; stepId: string; result: CompleteResult | null; errorCode: string | null }`.
    - `PlayEvent` =
      - `{type:"run-started", runId}` | `{type:"run-failed", code}` (`TRIAL_LIMIT`/`LEVEL_LOCKED` → `blocked`, lainnya → `failed`);
      - `{type:"hit", stepId, count}` | `{type:"segment", stepId, segmentIndex}` | `{type:"step-done", stepId}`;
      - `{type:"pause"}` | `{type:"resume"}` | `{type:"start"}`;
      - `{type:"complete-ok", result}` | `{type:"complete-failed", code}` | `{type:"retry"}`.
  - Aturan reducer:
    - Kejadian dengan `stepId` selain langkah aktif diabaikan.
    - `step-done` di langkah terakhir → `finishing`; di langkah lain → `stepIndex + 1`, `done = 0`.
    - `segment` → `done = segmentIndex + 1`.
    - `retry` → `initialPlayState`.
  - `CompleteResult = { streak: Streak; totalReadings: number; nextLevelUnlocked: boolean }`.

- [ ] **Step 1: Tulis tes yang gagal:**
  - `player.test.ts`: `toPlayerView(undefined, true)` → `{completedIds:[], streak:EMPTY_STREAK, totalReadings:0, isGuest:true}`; `levels` `{ "1":…, "3":… }` → `[1,3]` terurut; field rusak → nilai default.
  - `play-machine.test.ts`:
    - `"hit updates done"`;
    - `"ignores events of another stepId"`;
    - `"step-done on step 1 of Lv 3 moves to step 2 with done 0"`;
    - `"step-done on last step goes to finishing"`;
    - `"TRIAL_LIMIT run-failed goes to blocked"`;
    - `"TOO_FAST complete-failed goes to failed with errorCode"`;
    - `"retry resets"`;
    - `"pause then resume keeps done"`.
- [ ] **Step 2:** tes gagal.
- [ ] **Step 3: Implementasikan.** `usePlayer` dan `AuthProvider` tidak dites unit (perlu SDK + emulator). Cukup tipe yang ketat dan pemakaian di Task 8.
- [ ] **Step 4:** tes lulus, lalu lint, test, dan build.
- [ ] **Step 5: Checkpoint.** Pesan commit: `fitur: login tamu otomatis, data pemain, klien API, dan mesin layar main`.

### Task 7: Komponen game

**Files:**
- Create di `src/components/ui/`: `button.tsx`, `card.tsx`, `toast.tsx`.
- Create di `src/components/game/`: `hud.tsx`, `streak-badge.tsx`, `counter.tsx` (+ `counter.dom.test.tsx`), `mic-indicator.tsx`, `dzikir-display.tsx`, `progress-track.tsx`, `character.tsx`, `finish-marker.tsx`, `sky-decor.tsx`, `funfact-card.tsx` (+ `funfact-card.dom.test.tsx`), `trial-gate.tsx`, `model-download-dialog.tsx`, `level-map.tsx`, `level-node.tsx`.
- Modify: `src/app/dev/recognizer/` boleh dipakai sebagai tempat uji visual sementara, tapi jangan di-commit kalau mengubah perilaku debug.

**Interfaces:**
- Consumes: token Task 5, `useTheme`, `Level`, `MicState`, `Streak`/`displayStreak`.
- Produces (props):
  - `Button({ variant: "primary" | "secondary" | "ghost"; loading?: boolean } & ButtonHTMLAttributes)`.
  - `Card({ highlighted?: boolean; children })`.
  - `HUD({ title: string; backHref: string; streak?: number })`. Ikon api SVG (lucide `Flame`), bukan emoji.
  - `Counter({ done: number; total: number; finished: boolean })`. Teks visual selalu terbaru. Wilayah `aria-live="polite"` terpisah mengumumkan setiap bacaan kalau `total ≤ 33`, dan setiap kelipatan 10 serta saat selesai kalau `total > 33`.
  - `MicIndicator({ state: MicState; rms: number; progress?: { loaded: number; total: number } })`. Teks status untuk 9 state, termasuk `mic-lost`. Persen unduhan.
  - `DzikirDisplay({ step: LevelStep; done: number; stepLabel?: string })`:
    - step berulang: Arab 44 px, latin 16 px, arti 14 px `ink-muted`;
    - step bersegmen: daftar penggalan yang bisa digulir; yang aktif `ink` dan otomatis digulir ke tengah, yang lewat diberi centang, yang belum `ink-muted`.
  - `ProgressTrack({ index: number; total: number })`. Merender `Character` dan `FinishMarker` sesuai tema aktif. Posisi = `index / total` lebar lintasan, pegas `motion` 300 ms, langsung pindah kalau reduced motion.
  - `Character` dan `FinishMarker` berupa SVG per tema:
    - Fajar: pesawat kertas, finis siluet masjid;
    - Malam: pesawat dengan jejak cahaya emas (glow hanya di sini), finis bintang;
    - Arcade: pesawat pixel `shape-rendering="crispEdges"`, finis bendera.
  - `SkyDecor`: awan lembut (Fajar), bintang + bulan sabit (Malam), awan pixel + `--ground` (Arcade). `aria-hidden`.
  - `FunfactCard({ level: Level; onNext?: () => void; onRetry?: () => void; trialEnded?: boolean })`. Isinya: judul, `funfact.body`, `references` (kecil), `note` kalau `targetIsGameOnly`, dan tombol "Level berikutnya" / "Ulangi".
  - `TrialGate({ variant: "after-level-3" | "locked" })`. Teks "Daftar untuk lanjut. Progres kamu ikut tersimpan.", tombol ke `/daftar`, dan "Nanti saja" untuk `after-level-3`.
  - `ModelDownloadDialog({ open: boolean; sizeMb: number; onConfirm(): void; onCancel(): void })`. Ukuran model dan peringatan kuota data. Dialog memakai `<dialog>` native dengan fokus terjebak.
  - `LevelMap({ player: PlayerView; onOpenFunfact(levelId: number): void })` dan `LevelNode`:
    - dikelompokkan per bab: Bab 1 "Setelah salat", Bab 2 "Pagi & petang", Bab 3 "Harian", Bab 4 "Seratus kali sehari";
    - state node: `locked`, `trial-locked`, `open`, `completed` (centang + tombol buku funfact), `current` (berdenyut pelan, mati kalau reduced motion);
    - node terbuka adalah link ke `/main/{id}`.

- [ ] **Step 1: Tulis tes yang gagal:**
  - `counter.dom.test.tsx`: total 33 → live region berubah tiap bacaan; total 100 → live region tidak berubah dari 11 ke 12, berubah di 20, dan berubah saat `finished`.
  - `funfact-card.dom.test.tsx`: level dengan `targetIsGameOnly` menampilkan `note`; references tampil; klik "Ulangi" memanggil `onRetry`; `onNext` tidak diberikan → tombol "Level berikutnya" tidak ada.
- [ ] **Step 2:** tes gagal.
- [ ] **Step 3: Implementasikan.** Ikuti DESIGN-SYSTEM §5–§9:
  - Arcade memakai sudut 0, border 3 px, dan bayangan kotak yang "turun" saat tombol ditekan.
  - Semua warna lewat token.
  - Ikon lucide `aria-hidden`, kecuali yang menjadi satu-satunya isi tombol (beri `aria-label`).
- [ ] **Step 4:** tes lulus, lalu lint, test, dan build.
- [ ] **Step 5: Checkpoint.** Pesan commit: `fitur: komponen game (HUD, lintasan dan karakter per tema, hitungan, indikator mic, kartu funfact, gerbang trial, peta level)`.

### Task 8: Halaman beranda, peta level, dan layar main

**Files:**
- Create: `src/app/main/page.tsx`, `src/app/main/[levelId]/page.tsx`, `src/app/main/[levelId]/play-screen.tsx`, `src/app/daftar/page.tsx`.
- Modify: `src/app/page.tsx` (ganti template), `src/app/layout.tsx` (bungkus `ThemeProvider` + `AuthProvider`), `docs/ARCHITECTURE.md` §3, `README.md` (cara main lokal dengan emulator).

**Interfaces:**
- Consumes: semuanya dari Task 1–7.
- Perilaku:
  - **Beranda `/`:**
    - penjelasan singkat;
    - tombol "Main sekarang" ke `/main`;
    - janji privasi "Suaramu tidak pernah keluar dari HP-mu.";
    - `ThemePicker`.
    - Tidak menunggu model atau Firebase.
  - **Peta `/main`:**
    - `HUD` dengan `displayStreak`;
    - `LevelMap`;
    - pesan lembut kalau `streakAtRisk`: "Main satu level hari ini supaya streak {n} hari kamu tidak putus.";
    - funfact level yang sudah selesai bisa dibuka dari ikon buku (`FunfactCard` dalam `<dialog>`).
  - **Layar `/main/[levelId]`:**
    - Server component memvalidasi `levelId` (1–20, selain itu `notFound()`), lalu merender `PlayScreen`.
    - `PlayScreen` memakai `useReducer(playReducer)` dan satu `RecognizerClient` per halaman (`dispose` saat unmount).
    - Tamu yang membuka Lv ≥ 4 langsung melihat `TrialGate variant="locked"` (server juga menolak).
  - **Alur layar main:**
    1. Tekan **Mulai**.
    2. Kalau `!(await isModelCached(MODEL_URL))`, tampilkan `ModelDownloadDialog` (`sizeMb` 69).
    3. `POST /api/runs`. Kalau `run-failed`, tampilkan `TrialGate` atau galat.
    4. `client.start(levelId, stepIndex, done)`.
    5. Kejadian worker diteruskan ke reducer.
    6. Saat `stepIndex` reducer bertambah, panggil `client.start(levelId, stepIndex, 0)`.
    7. Saat `finishing`: `client.stop()`, lalu `POST /api/runs/{runId}/complete`.
    8. Animasi finis, lalu `FunfactCard`. Lv 3 untuk tamu ditambah `TrialGate variant="after-level-3"` setelah kartu.
    - Getar 15 ms setiap `hit`/`segment`.
    - **Jeda** = `client.pause()`. Lanjut = `client.start(levelId, stepIndex, done)`.
    - **Keluar** = link kembali ke `/main`. Progres tidak disimpan.
  - **Pesan galat `complete`:**
    - `TOO_FAST`: "Bacaanmu terlalu cepat untuk dihitung. Coba ulangi dengan tenang." dengan tombol Ulangi;
    - `RUN_NOT_FOUND`: "Sesi level ini sudah tidak berlaku. Mulai lagi, ya.";
    - `NETWORK`: tombol "Coba kirim lagi", yang memanggil ulang `complete` dengan `runId` yang sama.
  - **`/daftar`:** halaman sementara "Pendaftaran segera hadir. Progresmu aman tersimpan di perangkat ini sebagai tamu." dan link kembali. Rencana 3 menggantinya.

- [ ] **Step 1:** Implementasikan halaman dan `PlayScreen`.
- [ ] **Step 2: Uji ujung ke ujung di browser** dengan emulator (`npm run emulators` + `npm run dev`, `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`):
  - beranda → Main sekarang → peta (Lv 1 terbuka, Lv 4+ bergembok dengan "Daftar");
  - buka Lv 4 lewat URL → `TrialGate`;
  - buka Lv 1 → Mulai → dialog unduh → status Mendengarkan.
  Untuk menyelesaikan level tanpa membaca 33×, uji alur selesai dengan memanggil `dispatch` dari tes reducer, bukan dari UI. Jangan menambah tombol curang ke UI. Catat langkah yang hanya bisa diuji pemilik dengan suara.
- [ ] **Step 3:** Cek visual di 360×800 dan 1280×800 untuk 4 tema: lafal Arab elemen terbesar, tidak ada scroll horizontal, kolom layar main maks 480 px di desktop.
- [ ] **Step 4:** Perbarui ARCHITECTURE §3 (file baru) dan README.
- [ ] **Step 5:** `npm run lint`, `npm test`, `npm run test:emu`, `npm run build` lulus.
- [ ] **Step 6: Checkpoint.** Pesan commit: `fitur: beranda, peta level, dan layar main yang tersambung ke pengenal suara dan API`.

---

## Diserahkan ke Rencana 3

Daftar/masuk (link anonim), `register`, merge, profil, `POST /api/profile/settings` (tema ikut akun), leaderboard,
cron reset streak, halaman Tentang dan Privasi, deploy Vercel, penyajian model produksi, dan daftar cek PRD §7 di HP asli.
Efek suara finis (PRD §4.1 butir 4) juga ditunda ke Rencana 3, karena butuh aset suara yang belum ada.
