# Jariyah

Game web dzikir dengan suara. Pemain membaca dzikir, pengenal suara di browser menghitung bacaan, pesawat maju, dan
setelah target tercapai muncul faedah dzikir itu beserta dalilnya dari arsip Majelis Tarjih Muhammadiyah. Gratis,
tanpa iklan, untuk siapa saja. Suara pemain tidak pernah keluar dari perangkatnya.

Dokumen: [AGENTS.md](AGENTS.md) (mulai di sini), [docs/PRD.md](docs/PRD.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md),
[docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md), [docs/SETUP.md](docs/SETUP.md) (persiapan lengkap),
[docs/catatan/daftar-cek-rilis.md](docs/catatan/daftar-cek-rilis.md) (langkah pemilik sampai rilis).

## Main di komputer sendiri (dengan emulator Firebase)

Prasyarat: Node.js (lihat SETUP), Java 21 di `PATH` untuk emulator, lalu `npm install` sekali.
Tidak perlu akun Firebase: emulator memakai project `demo-jariyah`.

Terminal 1, emulator Auth + Firestore (auth 9099, firestore 8085, UI http://localhost:4000):

```bash
npm run emulators
```

Terminal 2, server pengembangan (otomatis mengunduh model suara ±66 MB sekali ke `public/models/`):

```bash
NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true \
FIRESTORE_EMULATOR_HOST=127.0.0.1:8085 \
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
GCLOUD_PROJECT=demo-jariyah \
npm run dev
```

Variabel `NEXT_PUBLIC_USE_FIREBASE_EMULATORS` menyambungkan browser ke emulator. Tiga variabel lainnya menyambungkan
Route Handler (`/api/runs`) ke emulator yang sama; tanpa itu server mencari kredensial asli. Di PowerShell, set dulu
dengan `$env:NAMA = "nilai"` untuk masing-masing variabel, lalu jalankan `npm run dev`.

Lalu buka http://localhost:3000:

1. Beranda → **Main sekarang**. Kamu otomatis masuk sebagai tamu.
2. Di peta level, Lv 1 terbuka. Lv 4 ke atas bergembok untuk tamu.
3. Buka Lv 1 → **Mulai** → setujui unduhan pengenal suara → izinkan mikrofon → baca "Subhanallah" 33 kali.
4. Setelah selesai muncul kartu funfact. Lv 1–3 bisa dimainkan tamu; setelah Lv 3 muncul ajakan mendaftar.

Mikrofon hanya bisa dipakai di `localhost` atau HTTPS. Emulator mendengarkan di `127.0.0.1`, jadi alur di atas
hanya untuk browser di komputer yang sama.

## Perintah

```
npm run dev         # server pengembangan
npm run emulators   # emulator Firebase Auth + Firestore
npm run lint
npm test            # tes unit dan DOM
npm run test:emu    # tes rules dan API di emulator
npm run build
```

## Rilis

Deploy ke Vercel dikerjakan pemilik. Ikuti [daftar cek rilis](docs/catatan/daftar-cek-rilis.md) dari atas: Firebase,
mirror model di Hugging Face, env Vercel termasuk `CRON_SECRET`, Authorized domains, lalu uji di HP asli lewat HTTPS.

## Lisensi model

Model pengenal suara Tilawa berlisensi NPL-1.2 (non-komersial). Situs ini harus tetap gratis, tanpa iklan dan fitur
berbayar. Keterangannya juga tampil di halaman `/tentang`.
