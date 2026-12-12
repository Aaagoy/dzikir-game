# Keputusan dan hal yang ditunda: Rencana 2 (game inti)

Branch `rencana-2-game-inti`, dibuat dari `rencana-1-fondasi-pengenal-suara` @ 0f07518. Catatan ini untuk diperiksa
pemilik: keputusan yang diambil tanpa bertanya, beserta risikonya kalau ternyata salah.

## Keputusan (urut waktu)

| # | Keputusan | Alasan | Kalau salah |
|---|---|---|---|
| R1 | Task 7 tidak mengubah `src/app/dev/recognizer`. Komponen dicek lewat halaman dev terpisah `/dev/components` (hanya dev, `notFound()` di produksi). | Baris rencana hanya membolehkan, tidak mewajibkan. | Tidak ada. |
| R2 | JDK 21 (Microsoft OpenJDK, dipasang via winget atas izin pemilik) dipakai lewat `JAVA_HOME` per perintah, bukan dengan mengubah skrip npm. | PATH mesin sudah diperbarui untuk shell baru. | Shell lama tanpa PATH baru gagal di `test:emu`. Caranya dicatat di SETUP. |
| R3 | Emulator Firestore memakai port **8085**, bukan 8080. | 8080 dipakai Tomcat XAMPP milik pemilik, dan itu tidak dimatikan. | Satu angka konfigurasi. |
| R4 | Route Handler tanpa `export const runtime`. | Dengan `cacheComponents` aktif baris itu membuat build gagal. Node.js sudah jadi runtime bawaan (dicek di dokumen Next). | Tidak ada. AGENTS.md dan rencana sudah diperbarui. |
| R5 | `--success` tema Arcade siang digelapkan dari #1F8A3B ke **#1F883A** (4,52:1). | AA adalah aturan global, nilai token hanya detail. | Satu nilai warna. |
| R6 | Event `complete-retry` di mesin layar main: kirim ulang hasil dengan runId yang sama. | Rencana meminta kirim ulang saat jaringan gagal. | Satu event. Diperluas oleh R8/R9. |
| R7 | Token baru `--scrim` per tema, selalu gelap, untuk latar dialog. Ditulis langsung di `dialog::backdrop` per tema dan dicatat di DESIGN-SYSTEM §3. | `ink/40` justru menerangkan halaman di tema Malam dan Arcade malam. | 4 nilai warna. |
| R8 | `complete` dibuat idempoten lewat `lastCompletedRun { runId, result }` di dokumen user. Panggilan ulang dengan runId yang sama mengembalikan hasil yang sama tanpa menghitung dua kali. | Kalau jawaban server hilang di jaringan, pemain sebelumnya diberi tahu "sesi kedaluwarsa" padahal hasilnya sudah tersimpan. | Satu field tambahan dan dokumen ARCHITECTURE §5.1/§6.2. |
| R9 | "Coba kirim lagi" tersedia untuk semua galat kecuali TOO_FAST dan RUN_NOT_FOUND. | Galat server sesaat tidak lagi memaksa pemain membaca ulang satu level. Aman berkat R8. | Satu syarat. |
| R10 | Kata-kata di ARCHITECTURE §6 (baris UNAUTHENTICATED) dan JSDoc `src/lib/api/auth.ts` keliru: gangguan server kunci Google tetap menjadi UNAUTHENTICATED (firebase-admin memetakannya ke `auth/argument-error`), bukan INTERNAL. Ditunda ke Rencana 3. | Hanya dokumen. Setelah R9 dampaknya nol. | Tidak ada. |

## Ditunda (minor)

- **Logika (T1):**
  - tes run-validation Lv 1 hanya memakai laju `steps[0]`;
  - `lastActiveDate` di masa depan direset diam-diam;
  - `addDays` melempar galat untuk tanggal rusak;
  - kasus `isUnlocked(2, [])` belum dites.
- **Firebase (T2):**
  - host emulator Auth di-hardcode di helper tes;
  - parsing host IPv6 belum ditangani;
  - satu baris panjang di SETUP.
- **API (T3):**
  - tes `hideFromLeaderboard` / tanpa nickname (Rencana 3);
  - noise stderr di tes rules.
- **Pengenal suara (T4):**
  - throttle level bisa membuang frame sekitar 100 ms;
  - progres akhir tidak dijamin terkirim saat total = 0;
  - beberapa jalur belum dites (mic-lost saat starting, start antre + jeda);
  - timestamp throttle tidak direset saat init ulang;
  - antrean bisa kehilangan bacaan terpotong (sudah diterima di dokumen evaluasi).
- **Tema (T5):**
  - tes picker memakai context tiruan;
  - border terpilih Arcade siang sama dengan border biasa (masih ada ikon centang);
  - sinkron antartab;
  - teks success Arcade siang hanya boleh di atas `--surface`.
- **Data pemain (T6):**
  - `isGuest` basi setelah akun anonim ditautkan (wajib ditangani di Rencana 3);
  - `JSON.stringify` di dalam try;
  - ref `signingIn` tidak direset saat cleanup.
- **Komponen (T7):**
  - Button loading memakai `disabled` sehingga fokus hilang (perbaiki di pass a11y);
  - node terkunci memakai `role=group` sehingga label terbaca dua kali;
  - TrialGate punya heading tambahan dan `/main` di-hardcode;
  - `rounded-none` berlebih;
  - lintasan Malam memakai `ring-ink/20` (token `--track` hampir sama dengan langit);
  - border Arcade malam samar;
  - `wantOpen` tetap false kalau pemanggil mengabaikan cancel;
  - utilitas `bg-scrim` belum dipakai.
- **Halaman (T8):**
  - `notFound()` di dalam Suspense bisa memberi HTTP 200 untuk id tak dikenal (hanya SEO);
  - judul ganda di layar selesai;
  - status "diblokir" kembali ke Mulai setelah halaman disembunyikan;
  - hasil yang tercatat saat halaman tersembunyi tidak menampilkan funfact (masih bisa dibaca dari peta).
- **Gelombang perbaikan akhir:**
  - kirim ulang setelah UNAUTHENTICATED tidak memaksa refresh token;
  - tamu offline tanpa cache tetap "memuat" tanpa batas waktu;
  - `logRouteError` bisa memuat path `users/<uid>` di route mendatang;
  - daftar teks Task 8 di rencana hanya menyebut NETWORK untuk kirim ulang;
  - baris RUN_NOT_FOUND di ARCHITECTURE §6 belum menyebut `lastCompletedRun`.

## Di luar cakupan rencana (untuk Rencana 3)

- **Keamanan dan kuota:**
  - App Check atau rate limit untuk sign-up anonim dan `POST /api/runs` (kuota Spark);
  - daftar akun lewat REST untuk melewati trial.
- **Fitur yang belum ada:**
  - cron reset streak;
  - leaderboard.
- **Pengecekan di perangkat:**
  - kontras di HP asli;
  - akurasi pengenal suara.
- **Sengaja ditunda:** efek suara finis.
