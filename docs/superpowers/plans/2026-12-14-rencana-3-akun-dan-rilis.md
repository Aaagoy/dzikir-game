# Rencana 3: Akun, Profil, Leaderboard, dan Siap Rilis — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tamu bisa mendaftar (email atau Google) tanpa kehilangan progres. Pemain lama yang masuk dari HP baru
mendapat progres tamunya digabung. Pemain terdaftar punya profil (nickname dan foto dengan jeda 7 hari, password,
sembunyi dari leaderboard, tema ikut akun, hapus akun) dan leaderboard streak. Halaman Tentang dan Privasi tersedia,
dan repo siap di-deploy ke Vercel oleh pemilik.

**Architecture:**
- Logika baru berupa fungsi murni di `src/lib/game/` dan `src/lib/time/`, dikerjakan dengan TDD dan waktu disuntikkan:
  cooldown, nickname, penggabungan progres, dan urutan tampil leaderboard.
- Endpoint baru adalah Route Handler dengan `firebase-admin` dan transaksi Firestore, diuji di emulator dengan pola yang
  sama seperti `runs`: fungsi inti menerima `now`, lalu `POST`/`GET` memanggilnya dengan `new Date()`.
- Klien menautkan akun tamu dengan Firebase Auth (`linkWithCredential` / `linkWithPopup`), lalu memanggil API.
- Alur akun ditulis sebagai fungsi yang menerima dependensi, supaya bisa dites tanpa Firebase asli.
- Leaderboard dibaca langsung dari Firestore klien (rules mengizinkan baca `leaderboard/*`).

**Tech Stack:** sama dengan Rencana 2 (Next.js 16, React 19, Tailwind 4, Vitest 5, `firebase`, `firebase-admin`,
`zod`, emulator). Tidak ada dependensi baru kecuali benar-benar perlu (catat alasannya).

**Spec:** `docs/superpowers/specs/2026-12-12-game-dzikir-design.md`. Sumber lain:
- `docs/PRD.md` §4.3, 4.4, 4.6, 4.7, 4.8, 4.9, 6, 7;
- `docs/ARCHITECTURE.md` §5, §6.3, §6.4, §6.5, §8, §9;
- `docs/DESIGN-SYSTEM.md` §7 (`Avatar`, `CooldownButton`, `LeaderboardRow`, `Toast`) dan §9.

Baca juga `AGENTS.md` dan `docs/catatan/2026-12-13-keputusan-rencana-2.md`.

## Global Constraints

- **Git:**
  - Kerja di branch `rencana-3-akun-dan-rilis`, yang dibuat dari `main` @ 29aa75a.
  - Checkpoint setiap task: `git add` file task itu, lalu `git commit` dengan **pesan berbahasa Indonesia yang mudah
    dipahami, tanpa Co-Authored-By atau atribusi AI**.
  - Jangan push dan jangan merge.
- **Audio tidak boleh keluar dari perangkat** (AGENTS aturan 1). Tidak ada fitur baru yang menyentuh pengenal suara.
- **Klien tidak menulis ke Firestore.** Rules tetap: klien hanya boleh membaca `users/{uid}` miliknya dan
  `leaderboard/*`. `nicknames/*` dan `mergeTickets/*` tidak bisa dibaca atau ditulis klien.
- **Server yang memutuskan:** nickname unik, jeda 7 hari (7 × 24 jam dari `nicknameChangedAt` / `avatarChangedAt`),
  kelayakan tiket merge, masuk ulang ≤ 5 menit untuk hapus akun, dan reset streak harian.
- **Bentuk error API** tetap `{ "error": { "code", "message", "availableAt"? } }`. Kode baru beserta status dan
  pesannya:

  | Kode | Status | Pesan (persis) |
  |---|---|---|
  | `COOLDOWN` | 429 | "Bisa diganti lagi pada {tanggal}." (`availableAt` diisi ISO) |
  | `NICKNAME_TAKEN` | 409 | "Nickname ini sudah dipakai. Coba yang lain." |
  | `NICKNAME_INVALID` | 400 | "Nickname 3–20 karakter: huruf, angka, spasi, atau _." (filter kata kasar: "Nickname ini tidak bisa dipakai.") |
  | `AVATAR_INVALID` | 400 | "Foto harus berformat WebP dan paling besar 80 KB." |
  | `MERGE_TICKET_INVALID` | 400 | "Penggabungan progres tidak berlaku lagi. Coba masuk sekali lagi." |
  | `REAUTH_REQUIRED` | 401 | "Masuk ulang dulu sebelum menghapus akun." |
  | `NOT_REGISTERED` | 403 | "Fitur ini hanya untuk pemain terdaftar." |

  `{tanggal}` diisi dengan `formatWibLongDate`, misalnya "Senin, 21 Des 2026".
- **Route Handler:**
  - memakai runtime Node.js bawaan (tanpa `export const runtime`);
  - input divalidasi dengan `zod`;
  - galat tak terduga dicatat dengan `logRouteError` lalu dijawab `INTERNAL`;
  - mengekspor fungsi inti `xxx(req, now)`.
- **Emulator:** project `demo-jariyah`, auth 9099, Firestore **8085**. Port 8080 dipakai Tomcat pemilik, jangan disentuh.
  Sebelum `test:emu` jalankan
  `export JAVA_HOME="/c/Program Files/Microsoft/jdk-21.0.13.103-hotspot"; export PATH="$JAVA_HOME/bin:$PATH"`.
- **Warna hanya lewat token tema.** Palet bawaan Tailwind sudah dimatikan (`--color-*: initial`).
- **Tampilan:**
  - Area sentuh minimal 44 px.
  - Fokus terlihat.
  - Hormati `prefers-reduced-motion`.
  - Kolom maksimal 480 px di HP, tanpa scroll horizontal di lebar 360 px.
- **Bahasa:**
  - Kode dan komentar dalam bahasa Inggris.
  - Teks untuk pemain dalam bahasa Indonesia.
  - Teks keagamaan hanya dari `src/content/levels.ts`. Halaman Tentang hanya menampilkan judul level dan rujukan dari
    file itu, ditambah penjelasan netral tentang sumber.
- **Foto profil:**
  - hanya tampil di profil dan HUD milik pemain sendiri, **tidak pernah** di leaderboard;
  - leaderboard memakai avatar inisial.
- **Syarat task selesai:** `npm run lint`, `npm test`, `npm run test:emu`, dan `npm run build` semuanya lulus.
- **Dokumen:** perubahan perilaku dicatat di dokumen yang sama dalam commit yang sama (ARCHITECTURE, PRD, SETUP).

## Review Focus

1. **Dua pemain mendaftar dengan nickname yang sama, berbeda huruf besar/kecil, pada saat yang sama.**
   - Harapan: tepat satu yang berhasil. Yang lain mendapat `NICKNAME_TAKEN`, akunnya tetap terdaftar tanpa nickname,
     dan tidak tampil di leaderboard sampai melengkapi profil.
   - Tes: Task 2, "register race: exactly one wins".
2. **Tiket merge dipakai dua kali, sudah lewat 10 menit, milik tamu yang sudah jadi akun tetap, atau dipakai akun itu
   sendiri.**
   - Harapan: `MERGE_TICKET_INVALID`, tanpa perubahan data.
   - Contoh wajib: streak 30 (terakhir kemarin) ditambah tamu hari ini menjadi 31.
   - Tes: Task 1 (`mergeStreak`), Task 2 (endpoint).
3. **Ganti nickname atau foto tepat di batas 7 hari, dan hapus foto.**
   - Harapan: 7 × 24 jam kurang 1 ms menghasilkan `COOLDOWN` dengan `availableAt` yang benar. Tepat 7 × 24 jam
     berhasil. Menghapus foto juga dihitung sebagai penggantian.
   - Tes: Task 1 (`canChange`), Task 3.
4. **Pemain yang streak-nya sudah putus (terakhir aktif 2 hari lalu) masih tersimpan tinggi di leaderboard sebelum cron
   jalan.**
   - Harapan: tampil dengan streak 0 di bawah pemain yang streak-nya masih hidup. Cron mengubahnya menjadi 0 tanpa
     menyentuh `best`.
   - Tes: Task 1 (`displayLeaderboard`), Task 3 (cron).
5. **Hapus akun dengan token yang sudah lama (masuk lebih dari 5 menit lalu).**
   - Harapan: `REAUTH_REQUIRED`, tanpa ada yang terhapus.
   - Setelah hapus akun berhasil: nickname bisa dipakai orang lain, baris leaderboard hilang, dan user Auth terhapus.
   - Tes: Task 2.

---

## Struktur file (Rencana 3)

```
src/lib/time/wib.ts                       + formatWibLongDate
src/lib/game/cooldown.ts (+test)          canChange, COOLDOWN_MS
src/lib/game/nickname.ts (+test)          normalizeNickname, validateNickname, nickname-blocklist.ts
src/lib/game/merge.ts (+test)             mergeStreak, mergeProgress
src/lib/game/leaderboard.ts (+test)       effectiveStreak, displayLeaderboard
src/lib/api/errors.ts                     + kode baru
src/lib/api/auth.ts                       verifyRequest -> + authTime
src/lib/api/leaderboard-doc.ts            leaderboardDocFor(user) (server)
src/app/api/nicknames/check/route.ts      GET
src/app/api/account/{register,merge-ticket,merge,delete}/route.ts
src/app/api/account/account.emu.test.ts
src/app/api/profile/{nickname,avatar,settings}/route.ts
src/app/api/leaderboard/me/route.ts
src/app/api/cron/reset-streaks/route.ts
src/app/api/profile/profile.emu.test.ts, src/app/api/cron/cron.emu.test.ts
vercel.json
src/lib/firebase/account.ts (+dom test)   alur daftar / masuk / merge / keluar / password / hapus
src/lib/firebase/auth-errors.ts           + pesan galat Firebase Auth berbahasa Indonesia
src/lib/firebase/auth-provider.tsx        + refresh setelah link, keluar → tamu baru
src/lib/game/player.ts                    PlayerView + profil
src/lib/theme/use-account-theme.ts        tema ikut akun
src/lib/profile/avatar-compress.ts (+test)
src/lib/sound/finish-chime.ts (+test)     efek suara finis (Web Audio, tanpa file aset)
src/components/ui/{avatar,cooldown-button,text-field}.tsx
src/components/game/{leaderboard-row,site-nav}.tsx
src/app/{daftar,masuk,lupa-password,lengkapi-profil,profil,leaderboard,tentang,privasi}/page.tsx
```

---

### Task 1: Logika murni akun, merge, dan leaderboard

**Files:**
- Create:
  - `src/lib/game/cooldown.ts`
  - `src/lib/game/nickname.ts`
  - `src/lib/game/nickname-blocklist.ts`
  - `src/lib/game/merge.ts`
  - `src/lib/game/leaderboard.ts`
  - beserta `*.test.ts` masing-masing.
- Modify: `src/lib/time/wib.ts` (+test).

**Interfaces:**
- Consumes:
  - `Streak` dan `EMPTY_STREAK` dari `streak.ts`;
  - `toWibDate` dan `addDays` dari `wib.ts`.
- Produces:
  - `COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000`.
  - `canChange(lastChangedAt: Date | null, now: Date): { ok: true } | { ok: false; availableAt: Date }`.
  - `formatWibLongDate(d: Date): string`.
    - Nama hari dan bulan dari array tetap: Minggu..Sabtu, dan Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des.
    - Contoh: `2026-12-21T03:00:00Z` → `"Senin, 21 Des 2026"`.
  - `normalizeNickname(raw: string): string`: trim, lalu spasi beruntun menjadi satu.
  - `validateNickname(raw: string): { ok: true; nickname: string; lower: string } | { ok: false; reason: "FORMAT" | "BLOCKED" }`.
    - Aturan: 3–20 karakter setelah normalisasi, hanya `[A-Za-z0-9 _]`.
    - BLOCKED kalau versi lowercase tanpa spasi dan `_` mengandung salah satu kata di `NICKNAME_BLOCKLIST`.
    - `NICKNAME_BLOCKLIST` berisi kata kasar umum bahasa Indonesia dan Inggris, disusun builder. Hindari kata pendek
      yang sering muncul di nama wajar.
  - `mergeStreak(a: Streak, b: Streak): Streak`, persis aturan ARCHITECTURE §6.3. `current` dihitung dari jarak hari
    `since..lastActiveDate` + 1.
  - `type MergeInput = { levels: Record<string, { firstCompletedAt: Date; lastCompletedAt: Date; timesCompleted: number }>; totalReadings: number; streak: Streak }`.
  - `mergeProgress(target: MergeInput, guest: MergeInput): MergeInput`:
    - `levels`: gabungan id; `timesCompleted` dijumlah; `firstCompletedAt` diambil yang paling awal, `lastCompletedAt`
      yang paling akhir.
    - `totalReadings`: dijumlah.
    - `streak`: `mergeStreak`.
  - `effectiveStreak(row: { currentStreak: number; lastActiveDate: string | null }, today: string): number`: 0 kalau
    `lastActiveDate` lebih lama dari kemarin.
  - `type BoardRow = { uid: string; nickname: string; currentStreak: number; bestStreak: number; totalReadings: number; lastActiveDate: string | null; streakSince: string | null }`.
  - `displayLeaderboard(rows: BoardRow[], today: string): (BoardRow & { shownStreak: number; rank: number })[]`.
    - Urutan: `shownStreak` turun, lalu `totalReadings` turun, lalu `streakSince` naik (null paling akhir), lalu `uid`.
    - `rank` dimulai dari 1, dan nilai yang persis sama mendapat rank yang sama.

- [ ] **Step 1: Tulis tes yang gagal.**
  - `cooldown.test.ts`:
    - `"null last change is always allowed"`
    - `"one ms before 7 days is blocked with availableAt = last + 7d"`
    - `"exactly 7 days is allowed"`
  - `wib.test.ts`:
    - `"formats Senin, 21 Des 2026"`
    - `"uses the WIB date across UTC midnight"`: `2026-12-20T17:30:00Z` → `"Senin, 21 Des 2026"`.
  - `nickname.test.ts`:
    - `"collapses spaces and trims"`
    - `"rejects 2 and 21 characters"`
    - `"rejects symbols and emoji"`
    - `"accepts 'Abu_Bakar 99'"`, dengan `lower === "abu_bakar 99"`
    - `"blocks a listed word hidden with spaces or underscores"`
  - `merge.test.ts`:
    - `"30-day streak ending yesterday + guest today = 31"`
    - `"account last active 3 days ago + guest today = 1, best stays 30"`
    - `"overlapping ranges keep the earliest since"`
    - `"empty side returns the other"`
    - `"mergeProgress sums totals and timesCompleted, keeps earliest firstCompletedAt"`
  - `leaderboard.test.ts`:
    - `"streak last active 2 days ago shows 0 and sorts below live streaks"`
    - `"ties broken by totalReadings then streakSince"`
    - `"equal rows share a rank"`
    - `"today and yesterday count as live"`
- [ ] **Step 2:** Jalankan `npx vitest run --project unit src/lib/game src/lib/time`. Hasil yang diharapkan: FAIL.
- [ ] **Step 3:** Implementasikan sampai semua tes di atas lulus.
- [ ] **Step 4:** Jalankan `npm run lint`, `npm test`, dan `npm run build`.
- [ ] **Step 5: Checkpoint.** Pesan commit:
  `fitur: aturan jeda 7 hari, validasi nickname, penggabungan progres tamu, dan urutan leaderboard`.

### Task 2: API akun (cek nickname, daftar, merge, hapus akun)

**Files:**
- Create:
  - `src/app/api/nicknames/check/route.ts`
  - `src/app/api/account/register/route.ts`
  - `src/app/api/account/merge-ticket/route.ts`
  - `src/app/api/account/merge/route.ts`
  - `src/app/api/account/delete/route.ts`
  - `src/lib/api/leaderboard-doc.ts`
  - `src/app/api/account/account.emu.test.ts`
- Modify:
  - `src/lib/api/errors.ts` (kode baru dari Global Constraints)
  - `src/lib/api/auth.ts`
  - `tests/emu-helpers.ts` (helper `signInEmail(email)` yang menghasilkan token baru; helper `deleteAuthUser` kalau perlu)
  - `tests/rules.emu.test.ts` (klien tidak bisa membaca `nicknames/*` dan `mergeTickets/*`)
  - `docs/ARCHITECTURE.md` §6, §6.3, §6.4: tabel kode, bentuk respons, dan perbaikan kalimat R10 tentang server kunci
    Google.
  - `src/app/api/runs/[runId]/complete/route.ts`: pakai `leaderboardDocFor`, tanpa mengubah perilaku.

**Interfaces:**
- Consumes:
  - Task 1: `validateNickname`, `mergeProgress`, `canChange`.
  - `UserDoc`, `newUserDoc`, `getAdmin`, dan helper emulator.
- Produces:
  - `verifyRequest(req)` → `{ uid, isGuest, authTime: Date } | null`. `authTime` berasal dari `decoded.auth_time` × 1000.
  - `leaderboardDocFor(user: UserDoc, now: Date): Record<string, unknown> | null`.
    - Mengembalikan null untuk tamu, untuk pemain tanpa nickname, dan untuk pemain yang `hideFromLeaderboard`.
    - Selain itu berisi field leaderboard ARCHITECTURE §5.1.
    - Dipakai oleh semua penulis leaderboard: complete, register, merge, nickname, settings, dan cron.
  - `GET /api/nicknames/check?n=` (token apa pun) → `200 { available: boolean, reason?: "FORMAT" | "BLOCKED" | "TAKEN" }`.
  - `POST /api/account/register { nickname }`:
    - Hanya untuk token non-tamu. Token tamu menghasilkan `NOT_REGISTERED`.
    - Dalam satu transaksi: buat `nicknames/{lower}`, buat atau perbarui `users/{uid}` (`isAnonymous=false`,
      `nickname`, `nicknameLower`, `nicknameChangedAt=null`), lalu tulis leaderboard lewat `leaderboardDocFor`.
    - Respons: `200 { nickname }`.
    - Kalau pemain sudah punya nickname yang sama: 200 dan idempoten.
    - Kalau pemain sudah punya nickname yang berbeda: `INVALID_REQUEST` dengan pesan
      "Ganti nickname lewat halaman Profil."
  - `POST /api/account/merge-ticket`:
    - Hanya untuk token tamu.
    - Membuat `mergeTickets/{uuid}` = `{ guestUid, createdAt, expiresAt: now + 10 menit, used: false }`.
    - Respons: `200 { ticketId }`.
  - `POST /api/account/merge { ticketId }`:
    - Hanya untuk token non-tamu.
    - Tiket valid kalau: ada, belum dipakai, `expiresAt > now`, `guestUid !== uid`, dan user Auth tamu masih anonim
      (`getUser(guestUid).providerData.length === 0`; user yang sudah tidak ada dianggap tidak valid).
    - Dalam satu transaksi: `mergeProgress` ke `users/{uid}` (dibuat malas kalau belum ada), hapus `users/{guestUid}`,
      tandai `used`, lalu perbarui leaderboard. `activeRun` dan `lastCompletedRun` tamu dibuang. Tema akun dipertahankan.
    - Setelah transaksi: `auth.deleteUser(guestUid)`. Kalau gagal cukup dicatat dengan `logRouteError`.
    - Respons: `200 { merged: true, streak, totalReadings }`.
  - `POST /api/account/delete { confirm: "HAPUS" }`:
    - Hanya untuk token non-tamu.
    - `now - authTime > 5 menit` → `REAUTH_REQUIRED`.
    - Dalam satu transaksi: hapus `users/{uid}`, `nicknames/{lower}`, dan `leaderboard/{uid}`. Setelah itu
      `auth.deleteUser(uid)`.
    - Respons: `200 { deleted: true }`.

- [ ] **Step 1: Tulis tes emulator yang gagal** di `account.emu.test.ts`, dengan memanggil fungsi inti dan
  menyuntikkan `now`:
  - `"check: format, blocked, taken (case-insensitive), available"`
  - `"register: guest token gets NOT_REGISTERED"`
  - `"register: sets nickname, isAnonymous false and creates leaderboard doc"`
  - `"register: same nickname twice is idempotent; another nickname is INVALID_REQUEST"`
  - `"register race: exactly one wins"`: dua user email, `Promise.all` dengan "Zahra" dan "zahra". Satu 200, satu
    `NICKNAME_TAKEN`, dan pemain yang kalah tidak punya nickname dan tidak punya dokumen leaderboard.
  - `"register: hidden player gets no leaderboard doc"`
  - `"merge-ticket: only for guests"`
  - `"merge: sums progress, extends streak 30+1 = 31, deletes guest doc and guest auth user, marks ticket used"`
  - `"merge: reused, expired (now = expiresAt), own-uid and non-anonymous-guest tickets are MERGE_TICKET_INVALID and change nothing"`
  - `"merge: guest without a users doc just marks the ticket used"`
  - `"delete: wrong confirm is INVALID_REQUEST; authTime older than 5 min is REAUTH_REQUIRED"`
  - `"delete: removes user, nickname and leaderboard docs and the auth user; nickname is free again"`
- [ ] **Step 2:** Jalankan `npm run test:emu`. Hasil yang diharapkan: FAIL.
- [ ] **Step 3:** Implementasikan semua endpoint. Lalu tambahkan tes rules untuk `nicknames` dan `mergeTickets`, dan
  perbarui ARCHITECTURE.
- [ ] **Step 4:** Jalankan `npm run test:emu`, `npm run lint`, `npm test`, dan `npm run build`. Semuanya harus lulus.
- [ ] **Step 5: Checkpoint.** Pesan commit:
  `fitur: API daftar dengan nickname unik, gabung progres tamu, dan hapus akun`.

### Task 3: API profil, peringkat saya, dan cron reset streak

**Files:**
- Create:
  - `src/app/api/profile/nickname/route.ts`
  - `src/app/api/profile/avatar/route.ts`
  - `src/app/api/profile/settings/route.ts`
  - `src/app/api/leaderboard/me/route.ts`
  - `src/app/api/cron/reset-streaks/route.ts`
  - `src/app/api/profile/profile.emu.test.ts`
  - `src/app/api/cron/cron.emu.test.ts`
  - `vercel.json`
- Modify:
  - `firestore.indexes.json` (kalau query cron butuh index lain)
  - `docs/ARCHITECTURE.md` §6.4 dan §6.5
  - `docs/SETUP.md` §7 (`vercel.json` sekarang ada di repo)

**Interfaces:**
- Consumes: Task 1 (`canChange`, `validateNickname`, `formatWibLongDate`, `effectiveStreak`), Task 2
  (`leaderboardDocFor`, `verifyRequest`, kode error).
- Produces:
  - `POST /api/profile/nickname { nickname }`:
    - Hanya untuk pemain terdaftar yang sudah punya nickname. Pemain tanpa nickname mendapat `INVALID_REQUEST` dengan
      pesan "Lengkapi profil dulu."
    - `canChange(nicknameChangedAt)` gagal → `COOLDOWN` dengan `availableAt`.
    - Dalam satu transaksi: hapus `nicknames/{lama}` (kalau key-nya berubah), buat `nicknames/{baru}`, perbarui user dan
      leaderboard, lalu `nicknameChangedAt = now`. Mengubah huruf besar/kecil saja tetap dihitung sebagai penggantian.
    - Respons: `200 { nickname, nextChangeAt }`.
  - `POST /api/profile/avatar { avatar: string | null }`:
    - Hanya untuk pemain terdaftar.
    - `avatar` harus diawali `data:image/webp;base64,` dan hasil decode-nya paling besar 80 × 1024 byte. Kalau tidak →
      `AVATAR_INVALID`.
    - Cooldown dihitung dari `avatarChangedAt`. `null` berarti hapus foto, dan itu juga dihitung sebagai penggantian.
    - Foto tidak pernah ditulis ke leaderboard.
    - Respons: `200 { nextChangeAt }`.
  - `POST /api/profile/settings { theme?, hideFromLeaderboard? }`:
    - Minimal satu field harus diisi.
    - `theme` boleh diubah tamu.
    - Tamu yang mengirim `hideFromLeaderboard` mendapat `NOT_REGISTERED`.
    - Sembunyi berarti `leaderboard/{uid}` dihapus. Tidak sembunyi berarti dokumen itu dibuat lagi lewat
      `leaderboardDocFor`.
    - Respons: `200 { theme, hideFromLeaderboard }`.
  - `GET /api/leaderboard/me`:
    - Hanya untuk pemain terdaftar.
    - Pemain yang tersembunyi atau belum punya nickname mendapat `{ rank: null }`.
    - Selain itu `{ rank, shownStreak, totalReadings }`, dengan `shownStreak = effectiveStreak(...)` (WIB dari `now`).
    - `rank` dihitung dengan count aggregation persis seperti di ARCHITECTURE §6.5.
  - `GET /api/cron/reset-streaks`:
    - Header `Authorization: Bearer ${CRON_SECRET}`. Kalau tidak cocok, atau env-nya kosong → 401 `UNAUTHENTICATED`.
    - Ambil semua `users` dengan `streak.lastActiveDate < kemarin(WIB now)` dan `streak.current > 0`, secara berhalaman
      (batch tulis ≤ 400).
    - Ubah `streak.current = 0` dan `leaderboard/{uid}.currentStreak = 0` kalau dokumennya ada. `best` dan `since` tidak
      disentuh.
    - Respons: `200 { reset: number }`.
  - `vercel.json` berisi `{ "crons": [{ "path": "/api/cron/reset-streaks", "schedule": "5 17 * * *" }] }`.

- [ ] **Step 1: Tulis tes emulator yang gagal:**
  - `"nickname: cooldown boundary 7d-1ms vs 7d with availableAt"`
  - `"nickname: swap frees the old key and updates leaderboard"`
  - `"nickname: taken by someone else is NICKNAME_TAKEN"`
  - `"avatar: non-webp or > 80 KB is AVATAR_INVALID"`
  - `"avatar: null removal counts for cooldown"`
  - `"avatar: never written to leaderboard"`
  - `"settings: guest may set theme; guest hide is NOT_REGISTERED"`
  - `"settings: hide removes and unhide recreates leaderboard doc"`
  - `"me: rank with ties, hidden gets null"`
  - `"me: broken streak shows 0"`
  - `"cron: wrong or missing secret is 401"`
  - `"cron: resets only streaks older than yesterday, keeps best, also leaderboard"`
  - `"cron: handles more than one batch"`: seed 450 user lama, lalu `reset === 450`.
- [ ] **Step 2:** Jalankan `npm run test:emu`. Hasil yang diharapkan: FAIL.
- [ ] **Step 3:** Implementasikan semua endpoint dan `vercel.json`, lalu perbarui dokumen.
- [ ] **Step 4:** Jalankan semua pemeriksaan (lint, test, test:emu, build). Semuanya harus lulus.
- [ ] **Step 5: Checkpoint.** Pesan commit:
  `fitur: API ganti nickname dan foto dengan jeda 7 hari, pengaturan, peringkat saya, dan cron reset streak`.

### Task 4: Lapisan klien akun

**Files:**
- Create:
  - `src/lib/firebase/account.ts` dan `src/lib/firebase/account.dom.test.ts`
  - `src/lib/theme/use-account-theme.ts` (+dom test)
- Modify:
  - `src/lib/firebase/auth-provider.tsx` (+test)
  - `src/lib/firebase/auth-errors.ts`
  - `src/lib/game/player.ts` (+test)
  - `src/lib/api/client.ts`: tambah `apiGet`
  - `src/components/game/theme-picker.tsx`: setelah `setPref`, panggil `onChange` dari hook tema akun

**Interfaces:**
- Consumes: semua endpoint dari Task 2 dan 3, serta `apiPost`.
- Produces:
  - `AuthValue` ditambah:
    - `providers: ("password" | "google.com")[]`
    - `email: string | null`
    - `refresh(): Promise<void>`: `getIdToken(true)`, lalu membaca ulang user supaya `isGuest` benar setelah link.
      Ini memperbaiki minor T6.
    - `signOutToGuest(): Promise<void>`: `signOut`, lalu provider membuat tamu baru.
  - `PlayerView` ditambah field berikut, dengan nilai aman kalau field-nya rusak:
    - `nickname: string | null`
    - `avatar: string | null`
    - `hideFromLeaderboard: boolean`
    - `theme: ThemePref`
    - `nicknameChangedAt: Date | null`
    - `avatarChangedAt: Date | null`
  - `account.ts`: setiap fungsi menerima `deps` (fungsi `firebase/auth`, `apiPost`, `auth`) supaya bisa dites, dan
    mengembalikan union hasil, bukan melempar galat.
    - `registerWithEmail({ email, password, nickname }, deps)` →
      `{ kind: "ok" } | { kind: "needs-nickname" } | { kind: "merged" } | { kind: "error"; message }`.
      - `linkWithCredential`, lalu `refresh`, lalu `POST register`.
      - `auth/email-already-in-use` atau `auth/credential-already-in-use`: kalau tamu punya progres, jalankan alur gabung
        (ticket → `signInWithEmailAndPassword` dengan kredensial yang sama → merge). Kalau tidak, cukup masuk.
      - Password salah untuk email yang sudah terdaftar → `error` dengan pesan
        "Email ini sudah terdaftar. Masuk dengan password akun itu."
    - `registerWithGoogle({ nickname }, deps)`:
      - `linkWithPopup`.
      - `auth/credential-already-in-use`: ambil `GoogleAuthProvider.credentialFromError`, lalu alur gabung dengan
        `signInWithCredential`.
    - `signInWithEmail` dan `signInWithGoogle`: kalau user saat ini tamu dan punya progres
      (`completedIds.length > 0`), ticket dulu, lalu masuk, lalu merge.
    - `sendReset(email)`:
      - mengirim `sendPasswordResetEmail`;
      - pesannya selalu "Kalau email itu terdaftar, tautan reset sudah dikirim." supaya tidak membocorkan apakah email
        terdaftar.
    - `changePassword(oldPw, newPw)`: `reauthenticateWithCredential`, lalu `updatePassword`. Password baru minimal 8
      karakter.
    - `deleteAccount({ password? })`: reauth (password, atau Google lewat `reauthenticateWithPopup`), lalu
      `POST delete { confirm: "HAPUS" }`, lalu `signOutToGuest`.
  - `authErrorMessage(code: string): string`: pemetaan kode `auth/*` yang umum ke pesan Indonesia, dengan pesan cadangan.
  - `useAccountTheme()`:
    - Saat pemain terdaftar dan `player.theme` pertama kali terbaca untuk uid itu, nilai akun menang lalu disalin ke
      localStorage (`setPref`).
    - `onChange(pref)` mengirim `POST /api/profile/settings { theme }` untuk pemain terdaftar. Galat diabaikan diam-diam,
      karena pilihan lokal tetap berlaku.

- [ ] **Step 1: Tulis tes yang gagal.** `account.dom.test.ts` memakai dependensi palsu:
  - `"register email: link → refresh → register ok"`
  - `"register email: NICKNAME_TAKEN gives needs-nickname"`
  - `"register email: existing email with guest progress runs ticket → sign in → merge"`
  - `"register google: credential-already-in-use merges via signInWithCredential"`
  - `"sign in without guest progress skips merge"`
  - `"merge failure after sign in still leaves the player signed in and reports the error"`
  - `"sendReset never reveals whether the email exists"`
  - `"deleteAccount: reauth → delete → sign out"`
  - `auth-provider.dom.test.tsx`:
    - `"refresh updates isGuest after link"`
    - `"signOutToGuest ends as a new anonymous user"`
  - `player.test.ts`: field profil baru dan nilai cadangannya.
  - `use-account-theme.dom.test.tsx`:
    - `"account theme wins once per uid"`
    - `"onChange posts settings only for registered"`
- [ ] **Step 2:** Jalankan tes-tes di atas. Hasil yang diharapkan: FAIL.
- [ ] **Step 3:** Implementasikan.
- [ ] **Step 4:** Jalankan semua pemeriksaan. Semuanya harus lulus.
- [ ] **Step 5: Checkpoint.** Pesan commit:
  `fitur: alur daftar, masuk, gabung progres, keluar, ganti password, dan hapus akun di klien, plus tema ikut akun`.

### Task 5: Halaman daftar, masuk, lupa password, dan lengkapi profil

**Files:**
- Create:
  - `src/components/ui/text-field.tsx`
  - `src/app/masuk/page.tsx`
  - `src/app/lupa-password/page.tsx`
  - `src/app/lengkapi-profil/page.tsx`
  - form client di samping masing-masing halaman
  - dom test untuk form daftar dan masuk
- Modify:
  - `src/app/daftar/page.tsx`: ganti placeholder
  - `src/app/main/map-screen.tsx`: kartu "Lengkapi profil" untuk pemain terdaftar tanpa nickname, dan toast setelah
    merge
  - `src/components/game/trial-gate.tsx`: tautan tetap ke `/daftar`
  - `docs/PRD.md` §4.3/4.4 kalau ada detail yang berubah

**Interfaces:**
- Consumes: Task 4 (`account.ts`, `useAuth`, `usePlayer`), `apiGet` (cek nickname), `Button`, `Card`, `Toast`.
- Produces:
  - `TextField({ label, error?, hint?, ...input })`:
    - label terlihat;
    - galat diumumkan lewat `aria-describedby` dan `role="alert"`;
    - tinggi minimal 44 px.
  - `/daftar`:
    - field nickname (cek ketersediaan dengan debounce 400 ms, hanya sebagai informasi), email, password (minimal 8),
      tombol "Daftar";
    - pemisah "atau", lalu "Daftar dengan Google" (field nickname tetap wajib);
    - tautan "Sudah punya akun? Masuk";
    - pemain yang sudah terdaftar langsung diarahkan ke `/profil`.
  - `/masuk`:
    - email, password, "Masuk", "Masuk dengan Google", tautan "Lupa password?" dan "Belum punya akun? Daftar";
    - setelah berhasil, kembali ke `/main`, dengan toast "Progres tamu digabung ke akunmu" kalau merge terjadi.
  - `/lupa-password`: email, lalu pesan netral dari `sendReset`.
  - `/lengkapi-profil`: form nickname, lalu `POST /api/account/register`, lalu `/main`.
  - Semua tombol submit menampilkan status loading tanpa kehilangan fokus. Perbaiki `Button` supaya memakai
    `aria-disabled` saat loading (minor T7 yang ditunda).

- [ ] **Step 1: Tulis dom test yang gagal**, dengan `account.ts` dimock:
  - `"daftar: shows NICKNAME_TAKEN inline and keeps input"`
  - `"daftar: needs-nickname routes to /lengkapi-profil"`
  - `"masuk: success with merge shows the merge toast on /main"`
  - `"lupa-password: shows the neutral message"`
  - `"loading button keeps focus (aria-disabled)"`
- [ ] **Step 2:** Jalankan tes itu. Hasil yang diharapkan: FAIL.
- [ ] **Step 3:** Implementasikan halaman-halamannya.
- [ ] **Step 4:** Cek di browser dengan emulator:
  - daftar email dari tamu yang sudah menyelesaikan Lv 1, lalu progres tetap ada;
  - masuk ke akun lain, lalu progres digabung;
  - lebar 360 px dan 1280 px di keempat tema.

  Google cukup dicek sampai popup emulator muncul. Setelah itu jalankan semua pemeriksaan.
- [ ] **Step 5: Checkpoint.** Pesan commit:
  `fitur: halaman daftar, masuk, lupa password, dan lengkapi profil yang menjaga progres tamu`.

### Task 6: Halaman profil

**Files:**
- Create:
  - `src/components/ui/avatar.tsx`
  - `src/components/ui/cooldown-button.tsx`
  - `src/lib/profile/avatar-compress.ts` (+test)
  - `src/app/profil/page.tsx` dan `profile-screen.tsx` (+dom test)
- Modify: `src/components/game/hud.tsx` (avatar kecil milik pemain sendiri, opsional)

**Interfaces:**
- Consumes: Task 3 endpoints, Task 4 (`account.ts`, `PlayerView`, `useAccountTheme`), `canChange`,
  `formatWibLongDate`, `ThemePicker`.
- Produces:
  - `Avatar({ nickname, src?, size })`:
    - dengan foto: `<img alt="Foto profil {nickname}">`;
    - tanpa foto: huruf pertama nickname di atas `--accent`, dengan teks `--on-accent`.
  - `CooldownButton({ availableAt: Date | null, children, ...button })`:
    - saat terkunci, tombolnya mati (`aria-disabled`) dan di bawahnya ada keterangan
      "Bisa diganti lagi pada {formatWibLongDate}".
  - `compressAvatar(file: Blob, deps?): Promise<{ ok: true; dataUrl: string } | { ok: false; message: string }>`:
    - `createImageBitmap`, crop tengah, canvas 256×256, lalu `toBlob("image/webp", q)`;
    - kualitas mulai 0.85 lalu turun 0.1 sampai paling rendah 0.35, sampai hasilnya ≤ 80 KB;
    - kalau tetap terlalu besar, atau file bukan JPG/PNG/WebP → `ok: false` dengan pesan Indonesia.
  - `/profil`: tamu diarahkan ke `/daftar`. Isinya:
    - avatar dan nickname;
    - ganti nickname (CooldownButton);
    - ganti atau hapus foto (CooldownButton);
    - ganti password (hanya kalau provider `password`);
    - saklar "Sembunyikan aku dari leaderboard";
    - ThemePicker (tema ikut akun);
    - saklar "Suara saat finis" (Task 8);
    - streak sekarang dan streak terbaik;
    - "Keluar";
    - "Hapus akun": dialog yang mewajibkan mengetik `HAPUS`, lalu masuk ulang, lalu hapus.

- [ ] **Step 1: Tulis tes yang gagal:**
  - `avatar-compress.test.ts`:
    - `"lowers quality until ≤ 80 KB"`
    - `"rejects gif"`
    - `"fails clearly when still too big at 0.35"`
  - dom test:
    - `"cooldown shows the date and blocks submit"`
    - `"COOLDOWN from server shows availableAt"`
    - `"password section hidden for google-only"`
    - `"delete requires typing HAPUS"`
    - `"hide toggle posts settings"`
- [ ] **Step 2:** Jalankan tes itu. Hasil yang diharapkan: FAIL.
- [ ] **Step 3:** Implementasikan.
- [ ] **Step 4:** Cek di browser dengan emulator: ganti nickname dua kali (yang kedua harus terkunci dengan tanggal),
  unggah foto, sembunyi lalu muncul lagi, dan hapus akun. Setelah itu jalankan semua pemeriksaan.
- [ ] **Step 5: Checkpoint.** Pesan commit:
  `fitur: halaman profil dengan ganti nickname dan foto berjeda, password, sembunyi dari leaderboard, tema, dan hapus akun`.

### Task 7: Halaman leaderboard dan navigasi

**Files:**
- Create:
  - `src/components/game/leaderboard-row.tsx`
  - `src/components/game/site-nav.tsx`
  - `src/app/leaderboard/page.tsx` dan `leaderboard-screen.tsx` (+dom test)
- Modify:
  - `src/app/main/map-screen.tsx`: SiteNav
  - `src/app/page.tsx`: tautan Tentang dan Privasi di kaki halaman

**Interfaces:**
- Consumes:
  - `displayLeaderboard`, `useWibToday`;
  - `getDb()` dari `firebase/firestore.ts`, dengan query
    `orderBy("currentStreak","desc"), orderBy("totalReadings","desc"), orderBy("streakSince","asc"), limit(50)`;
  - `GET /api/leaderboard/me`, `Avatar`.
- Produces:
  - `LeaderboardRow({ rank, nickname, shownStreak, totalReadings, variant: "normal" | "me" | "top" })`:
    - avatar inisial saja;
    - total bacaan tampil kecil sebagai penentu kalau seri;
    - top 3 dan baris "kamu" dibedakan dengan teks atau ikon juga, bukan hanya warna.
  - `/leaderboard`:
    - judul, keterangan aturan urutan, dan 50 teratas;
    - baris "Posisi kamu" kalau pemain terdaftar tidak masuk 50 besar;
    - ajakan "Daftar supaya bisa masuk leaderboard" untuk tamu;
    - catatan untuk pemain yang tersembunyi;
    - status loading, kosong, dan galat (pesan offline seperti di peta);
    - hasil query di-cache di memori selama 60 detik per kunjungan halaman, supaya hemat baca Spark.
  - `SiteNav`: navigasi ringkas di peta, berisi:
    - Leaderboard;
    - Profil (terdaftar) atau Masuk/Daftar (tamu);
    - Tentang.

    Semua butir punya label teks dan area sentuh 44 px.

- [ ] **Step 1: Tulis dom test yang gagal**, dengan query dan `apiGet` dimock:
  - `"broken streak row shows 0 and sorts below"`
  - `"me row appended when outside top 50"`
  - `"guest sees the register prompt, not a me row"`
  - `"never renders a photo"`
- [ ] **Step 2:** Jalankan tes itu. Hasil yang diharapkan: FAIL.
- [ ] **Step 3:** Implementasikan.
- [ ] **Step 4:** Cek di browser dengan data seed di emulator, di keempat tema dan di lebar 360 px. Setelah itu
  jalankan semua pemeriksaan.
- [ ] **Step 5: Checkpoint.** Pesan commit: `fitur: halaman leaderboard streak dan navigasi antarhalaman`.

### Task 8: Tentang, Privasi, suara finis, dan persiapan rilis

**Files:**
- Create:
  - `src/app/tentang/page.tsx`
  - `src/app/privasi/page.tsx`
  - `src/lib/sound/finish-chime.ts` (+test)
  - `docs/catatan/daftar-cek-rilis.md`
- Modify:
  - `src/app/main/[levelId]/play-screen.tsx`: putar suara finis
  - `docs/SETUP.md` §3, §4, §7
  - `README.md`
  - `docs/ARCHITECTURE.md` §3: struktur akhir
  - `docs/PRD.md` §4.1 butir 4: cara suara dibuat

**Interfaces:**
- Consumes: `LEVELS` (judul dan `funfact.references` saja), `ThemePicker`, dan saklar suara.
- Produces:
  - `SOUND_STORAGE_KEY = "jariyah:sound"`, dengan nilai `"on" | "off"` dan default `"on"`.
  - `useFinishSound(): { enabled, setEnabled }`.
  - `playFinishChime(ctxFactory?)`:
    - dua nada lembut dari `OscillatorNode` (bukan file audio), sekitar 600 ms, gain ≤ 0,15;
    - diputar **setelah** `client.stop()` selesai dan fase menjadi `done`, hanya kalau `enabled`;
    - tidak pernah diputar selama mic menyala.
  - Saklar "Suara finis" ada di layar selesai (tombol ghost kecil) dan di profil.
  - `/tentang`:
    - cara bermain;
    - daftar 20 level per bab (judul dan rujukan dari `levels.ts`);
    - penjelasan bahwa dalil diambil dari arsip Majelis Tarjih Muhammadiyah lewat ChatHPT
      (https://hpt.muhammadiyah.or.id);
    - cara kerja pengenal suara di perangkat;
    - lisensi model Tilawa NPL-1.2 non-komersial, dengan tautan ke repo Tilawa;
    - batas anti-curang (ARCHITECTURE §9).
  - `/privasi`:
    - yang disimpan (ARCHITECTURE §5: progres, streak, nickname, foto opsional, email lewat Firebase Auth);
    - yang tidak disimpan (suara, transkrip, skor, IP, lokasi; tanpa analitik);
    - yang disimpan di browser (tema, suara);
    - cara menghapus akun.
  - `docs/catatan/daftar-cek-rilis.md`: langkah pemilik dalam urutan yang bisa diikuti:
    - proyek Firebase asli;
    - provider Anonymous, Email, dan Google;
    - *email enumeration protection*;
    - Authorized domains;
    - deploy rules dan index;
    - env Vercel termasuk `CRON_SECRET`;
    - mirror model Hugging Face dan `NEXT_PUBLIC_MODEL_URL`;
    - daftar cek PRD §7 di HP asli;
    - cek ulang teks funfact di ChatHPT.

- [ ] **Step 1: Tulis tes yang gagal** di `finish-chime.test.ts`:
  - `"does nothing when disabled"`
  - `"schedules two notes with gain ≤ 0.15 on a fake AudioContext"`
  - `"default is on; stored off is respected"`

  Tambah juga dom test di play-screen: `"chime plays after stop, only on done"`.
- [ ] **Step 2:** Jalankan tes itu. Hasil yang diharapkan: FAIL.
- [ ] **Step 3:** Implementasikan semuanya, lalu perbarui dokumen.
- [ ] **Step 4:** Cek di browser kedua halaman statis di keempat tema dan di lebar 360 px. Setelah itu jalankan semua
  pemeriksaan.
- [ ] **Step 5: Checkpoint.** Pesan commit:
  `fitur: halaman Tentang dan Privasi, suara finis yang bisa dimatikan, dan daftar cek rilis untuk pemilik`.

## Diserahkan ke pemilik (setelah Rencana 3)

Deploy ke Vercel, proyek Firebase asli, mirror model di Hugging Face, rekaman uji dan penyetelan `eval:speech`,
daftar cek PRD §7 di HP asli, dan cek ulang teks funfact di ChatHPT. Semuanya ada di
`docs/catatan/daftar-cek-rilis.md`.
