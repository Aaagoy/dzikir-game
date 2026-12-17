# Perbaikan dari hasil critique, 17 Desember 2026

Critique impeccable (skor 27/40, laporan di `.impeccable/critique/2026-12-17T01-09-02Z__src-app-page-tsx.md`)
menemukan 2 masalah P1 dan 3 masalah P2. Pemilik meminta semua rekomendasi dikerjakan. Catatan ini merangkum
keputusan yang diambil sendiri, supaya bisa diperiksa.

## Yang diubah

1. **Layar main sebelum Mulai.** Ada petunjuk "Tekan Mulai, lalu baca dzikir di atas dengan suara, N kali" (atau
   "satu kali", atau "bagian demi bagian" untuk bacaan panjang). Jumlahnya diambil dari data level, jadi tidak ada isi
   agama baru. Di bawahnya ada catatan bahwa browser akan meminta izin mikrofon dan suara diolah di perangkat.
2. **Mic ditolak.** Tombol "Lanjut" diganti "Muat ulang", dan langkahnya dipecah satu baris per perangkat.
3. **Beranda.** "Masuk" dan "Daftar" langsung tampil, tidak menunggu login tamu lewat jaringan. Pemain terdaftar
   melihatnya sekejap sebelum berganti ke "Profil".
4. **Peta level.**
   - Kartu di atas peta membawa ke level berikutnya: "Mulai dari sini" sebelum finis pertama, lalu "Lanjut main".
   - Tamu yang sudah menyelesaikan Lv 1–3 mendapat ajakan daftar di tempat itu.
   - Level setelah masa coba tampil untuk tamu sebagai judul saja, dengan satu tombol "Daftar, buka N level" per
     bab. Sebelumnya ada 17 baris bergembok yang masing-masing menuju /daftar.
   - Judul level boleh dua baris, tidak lagi terpotong.
5. **Catatan kecil.**
   - Lencana streak tidak tampil sebelum level pertama selesai.
   - Awan dan bintang hanya di layar pertama, supaya tidak menimpa teks di beranda versi HP.
   - Judul halaman di HUD 24 px dari `lg`; "Posisi kamu" di leaderboard 18 px.
   - Paragraf dan butir daftar memakai `text-wrap: pretty`, supaya tidak ada satu kata sendirian di baris terakhir.
   - Logo "G" Google di tombol Google.

## Keputusan

- **D1. Catatan izin mikrofon hanya tampil selama situs belum memegang izin.** Dicek lewat Permissions API, yang
  hanya membaca status dan tidak pernah meminta mic. Kalau browser tidak bisa menjawab, catatannya tetap tampil.
- **D2. Tamu baru tetap diarahkan ke peta, bukan langsung ke Lv 1.** Beranda sengaja tidak memuat database, jadi
  tidak bisa tahu progres tamu. Kartu "Mulai dari sini" di atas peta sudah membuat Lv 1 tinggal satu ketukan.
- **D3. Logo Google dari file statis.** Logo Google harus memakai warna aslinya, jadi disimpan di
  `public/brand/google-g.svg`. Komponen tetap tidak memakai hex langsung (aturan 8). Pengecualian ini dicatat di
  DESIGN-SYSTEM §3.
- **D4. Streak yang pernah ada lalu putus tetap tampil 0.** Pemain itu sudah pernah melihat streak-nya tumbuh, jadi
  angka 0 adalah informasi, bukan teguran.

## Belum dikerjakan

- Tanah hijau tema Arcade berhenti di lebar 1152 px pada layar lebar.
- Peta sebagai jalur perjalanan bergambar. Ini desain ulang besar; lebih baik menunggu masukan pemain.
- Pertanyaan leaderboard publik dan ikhlas. Ini keputusan konsep pemilik.
