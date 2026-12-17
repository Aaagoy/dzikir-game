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
- **D2. (Diganti oleh D6.) Tamu baru tetap diarahkan ke peta, bukan langsung ke Lv 1.** Beranda sengaja tidak memuat database, jadi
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

## Putaran kedua (critique ulang 28/40)

Pemilik meminta kelima temuan putaran kedua dikerjakan.

1. **Peta tidak lagi menunggu selamanya.** Kalau peta masih memuat setelah 15 detik, muncul pesan dan tombol
   "Muat ulang". Pesan galat masuk tamu dan galat progres sekarang menyuruh muat ulang dulu, baru memeriksa internet
   kalau masih gagal, dan keduanya punya tombol "Muat ulang".
2. **Tombol Mulai** menampilkan "Menyiapkan…" dengan putaran selama status login belum diketahui, bukan tombol pudar
   tanpa penjelasan.
3. **Beranda versi HP:**
   - Pratinjau layar main sekarang tampil di HP juga (ringkas, di bawah tombol), menggantikan pesawat di lintasan.
   - Paragraf penjelasan dipecah jadi dua paragraf pendek. Isinya sama, kecuali "Gratis, tanpa iklan" yang pindah ke
     kalimat di bawah tombol.
   - Pil "Mendengarkan…" di pratinjau dihapus.
4. **Batas tamu dan manfaat daftar** disebut di bawah "Main sekarang" dan di pembuka /daftar.
5. **Kunjungan pertama langsung ke Lv 1** (lihat D6).

- **D5. Jumlah level dan batas tamu di teks diambil dari kode** (`LEVELS.length`, `TRIAL_MAX_LEVEL`), supaya teks
  tidak ketinggalan kalau angkanya berubah.
- **D6. "Main sekarang" membuka Lv 1 pada kunjungan pertama, lalu peta setelahnya.** Beranda tetap tidak memuat
  database. Yang dipakai adalah penanda kecil di browser (`jariyah:played`), yang dipasang saat level selesai atau saat
  peta menampilkan progres. Halaman Privasi menyebut penanda ini.
  - Akibatnya, pemain terdaftar yang membuka beranda di perangkat baru sekali dibawa ke Lv 1. Dari sana tombol kembali
    menuju peta.
  - Render server mengarah ke peta, pilihan aman kalau tombol ditekan sebelum halaman siap.
- **D7. "Terakhir diperbarui" di /privasi diganti ke 17 Desember 2026**, karena isinya bertambah.

### Belum dikerjakan dari putaran kedua

- Kartu funfact belum menyebut bacaan yang baru selesai, dan rujukan dalil masih teks paling kecil di kartu itu.
- Kata Inggris (Leaderboard, streak, Nickname) masih dipakai. Itu kosakata produk; diganti hanya kalau pemilik mau.
