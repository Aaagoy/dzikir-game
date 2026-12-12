# AGENTS.md

Panduan untuk agen AI apa pun (Claude, GPT, Gemini, Copilot, dll.) yang mengerjakan proyek ini.
Baca file ini dulu, lalu dokumen yang relevan di bawah sebelum mengubah apa pun.

## Proyek

Game web dzikir (nama kerja "Jariyah"). Pemain membaca dzikir dengan suara, pengenal suara di browser menghitung bacaan,
pesawat maju, dan setelah target tercapai muncul funfact tentang faedah dzikir itu beserta dalil dari arsip Majelis Tarjih
Muhammadiyah. Gratis, untuk siapa saja, dan tujuannya membuat orang lebih sering berdzikir.

## Peta dokumen

| Butuh apa | Baca |
|---|---|
| Keputusan desain, tujuan, dan larangan | `docs/superpowers/specs/2026-12-12-game-dzikir-design.md` |
| Fitur dan aturan main | `docs/PRD.md` |
| Struktur kode, data, API, dan pengenal suara | `docs/ARCHITECTURE.md` |
| Warna, font, komponen, dan tema | `docs/DESIGN-SYSTEM.md` |
| Menyiapkan dan menjalankan proyek | `docs/SETUP.md` |
| Isi 20 level dan dalilnya | `docs/riset/2026-12-12-dalil-level-chathpt.md` |
| Rencana implementasi | `docs/superpowers/plans/` (kalau sudah ada) |

## Stack

Next.js (App Router) + TypeScript strict, Tailwind CSS 4, ESLint, Vitest, Firebase Auth + Firestore (paket Spark),
firebase-admin di Route Handlers, `@tilawa/core` + `onnxruntime-web` di Web Worker, dan Vercel.

## Perintah

```
npm run dev         # server pengembangan (otomatis mengunduh model)
npm run emulators   # emulator Firebase Auth + Firestore
npm run lint
npm test            # tes unit
npm run test:emu    # tes rules dan API di emulator
npm run build
```

Sebelum menyatakan pekerjaan selesai, `lint`, `test`, `test:emu`, dan `build` harus lulus, dan buktinya ditunjukkan.

## Aturan wajib

1. **Audio tidak boleh keluar dari perangkat pemain.** Tidak boleh ada upload, penyimpanan, log, atau analitik yang
   membawa audio, fitur audio, transkrip, atau skor pengenalan. Yang keluar dari worker hanya kejadian "bacaan dikenali".
2. **Jangan mengarang konten keagamaan.** Lafal, arti, faedah, dan rujukan hanya boleh diambil dari
   `docs/riset/2026-12-12-dalil-level-chathpt.md`. Kalau butuh dzikir atau faedah baru, berhenti dan minta pemilik
   mengeceknya di ChatHPT (https://hpt.muhammadiyah.or.id). Ikuti redaksi naskah Tarjih persis.
3. **Klien tidak menulis ke Firestore.** Semua penulisan lewat Route Handler yang memverifikasi ID token. Rules
   menolak semua tulis dari klien.
4. **Server yang memutuskan:** batas trial 3 level, level terbuka, durasi wajar, cooldown 7 hari, dan streak (jam server, WIB).
5. **Tidak ada fitur komersial** (iklan, berbayar). Lisensi model Tilawa NPL-1.2 non-komersial.
6. **Jangan commit rahasia atau file besar:** `.env*`, service account, `public/models/`, `public/ort/`, `eval-audio/`.
   Jangan mengunduh audio dari YouTube atau situs lain. Rekaman uji disiapkan pemilik.
7. **Git:** repo sudah ada (`origin` = GitHub `Aaagoy/dzikir-game`, branch utama `main`). Jangan `git init`.
   Commit boleh dilakukan sendiri setiap selesai satu task, dengan **pesan berbahasa Indonesia** dan **tanpa baris
   `Co-Authored-By` atau atribusi AI apa pun**. Kerjakan di branch fitur, bukan langsung di `main`. Push dan merge
   hanya kalau pemilik meminta.
8. **Warna lewat token tema.** Komponen tidak memakai hex langsung (lihat DESIGN-SYSTEM §3).
9. **Logika bisnis = fungsi murni + TDD** di `src/lib/game/` dan `src/lib/time/`. Waktu selalu disuntikkan sebagai parameter.

## Konvensi

- Kode, nama variabel, dan komentar dalam bahasa Inggris. Teks untuk pemain dalam bahasa Indonesia.
- Route Handler memakai runtime Node.js bawaan (tanpa `export const runtime`, karena `cacheComponents` aktif), validasi input dengan `zod`, dan bentuk error dari ARCHITECTURE §6.
- `src/lib/firebase/admin.ts` hanya untuk server (`import "server-only"`).
- Komponen client hanya diberi `"use client"` kalau memang perlu.
- Kalau mengubah perilaku yang tertulis di dokumen, perbarui dokumennya di perubahan yang sama.

## Kalau ragu

Keputusan yang mengubah apa yang dibangun (fitur, isi keagamaan, privasi, biaya) ditanyakan ke pemilik. Detail teknis
yang tidak mengubah hasil boleh diputuskan sendiri, lalu dicatat.
