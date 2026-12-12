# Catatan perubahan: impeccable critique halaman debug (12 Desember 2026)

Pemilik mengizinkan semua perbaikan dari critique ini dan akan memeriksanya nanti. File ini mencatat apa yang diubah,
apa yang sengaja tidak diubah, dan alasannya.

Target: `/dev/recognizer` (`src/app/dev/recognizer/`). Halaman ini hanya untuk pengembangan, jadi mode-nya Operate.
Beranda masih template create-next-app dan baru diganti di Rencana 2, jadi tidak ikut dinilai.

## Hasil critique

- Skor Nielsen **27/40** (Acceptable). Laporan lengkap ada di `.impeccable/critique/` (lokal, tidak di-commit).
- Detector sebelum perbaikan: 1 `low-contrast` (tombol Mulai 3,7:1) di URL, ditambah overlay `low-contrast` teks
  zinc-500 di latar gelap (4,1:1, 3 elemen), dan `overused-font` di `globals.css` (Arial bawaan template).
- Detector sesudah perbaikan: **0 temuan** di 1280x800, 390x844, dan scan sumber `src/app/dev/recognizer`.

## Yang diubah

| # | Prioritas | Masalah | Perubahan |
|---|---|---|---|
| 1 | P1 | Di Level 5 (Ayat Kursi), select Langkah melebar 2393 px, sehingga halaman 1024 px bisa digeser ke samping | Label diberi `min-w-0` dan select `w-full`. Teks opsi dipotong di 48 karakter dengan "…". Lebar halaman sekarang tetap 1024 px. |
| 2 | P1 | Lafal Arab penggalan 14 px, font cadangan, dan tanpa `lang="ar"` | Lafal Arab diberi baris sendiri: **Scheherazade New** (sesuai DESIGN-SYSTEM) 36 px, tinggi baris 1,6, `lang="ar" dir="rtl"`. Latin ada di bawahnya. Font dimuat lewat `next/font/google` di `page.tsx`. |
| 3 | P2 | Kontras: Mulai (putih di emerald-600) 3,7:1, Jeda (putih di amber-500) ±2,1:1, teks redup zinc-500 4,1:1 | Mulai memakai emerald-700. Jeda memakai amber-400 dengan teks gelap. Teks redup jadi zinc-600 (terang) / zinc-400 (gelap). Label "selesai" emerald-700 / emerald-400. |
| 4 | P2 | Hitungan dan status tidak diumumkan ke pembaca layar | `aria-live="polite"` di status dan hitungan (hitungan juga `aria-atomic`). |
| 5 | P2 | Di HP tombol ada di atas, tinggi 40 px, dan tidak menempel | Di bawah breakpoint `sm`, bar Mulai/Jeda/Stop menempel di dasar layar (sticky). Tombol minimal 44 px dan dibagi rata. Di desktop tata letaknya tetap seperti semula. |
| 6 | P2 | Hitungan kecil, meter tipis, dan garis ambang hanya dijelaskan lewat tooltip | Hitungan jadi `text-5xl`, meter 16 px. Ada teks "di atas ambang / di bawah ambang / mic tidak aktif" dan keterangan garis ambang. Garis ambang tidak merah lagi (merah dipakai untuk galat). |
| 7 | P3 | Log kejadian campur bahasa ("hit … →") dan tanpa waktu | Log memakai bahasa Indonesia dengan jam, misalnya "10:21:05 bacaan ke-3 terhitung (lv1-tasbih)". |
| 8 | Kecil | Fokus keyboard memakai bawaan browser | Select dan tombol diberi outline fokus emerald. |
| 9 | Kecil | `<html lang="en">` padahal teks berbahasa Indonesia | `src/app/layout.tsx` jadi `lang="id"`. |

Selain itu ada `.claude/launch.json` (konfigurasi `npm run dev` untuk panel pratinjau aplikasi Claude).

## Yang sengaja tidak diubah

- **Token tema (AGENTS aturan 8).** Halaman debug masih memakai kelas palet Tailwind (zinc, emerald, amber). Token
  tema dari DESIGN-SYSTEM baru dibangun di Rencana 2. Saat itu halaman ini sebaiknya ikut memakai token.
- **Beranda, judul "Create Next App", dan font Arial di `globals.css`.** Semua masih bawaan template dan diganti
  sekaligus saat tema dibangun di Rencana 2.
- **Pintasan keyboard (spasi untuk Mulai/Jeda) dan lompat ke penggalan N.** Berguna, tapi menambah logika ke alat dev.
  Lebih tepat dipertimbangkan untuk layar main.
- **Stop menghapus hitungan tanpa konfirmasi.** Untuk alat uji, cepat lebih penting daripada aman.
- **Tidak ada perkiraan waktu dan tombol batal untuk unduhan model (±69 MB).** Ini masuk catatan Rencana 2 (layar
  pemuatan untuk pemain).

## Pertanyaan dari critique untuk pemilik

1. Apakah halaman ini sebaiknya menjadi draf pertama layar main dengan token DESIGN-SYSTEM, supaya uji pengenal suara
   sekaligus menguji keterbacaan tata letak sungguhan?
2. Kalau bacaan terlewat, perlu tidak halaman ini menampilkan penyebabnya (di bawah ambang energi, skor model kurang,
   atau terpotong batas waktu)? Ini butuh kejadian tambahan dari worker, dan isinya tetap tidak boleh berupa audio atau
   skor yang keluar dari perangkat.

## Bukti

- `npm run lint`: bersih.
- `npm test`: 140/140 lulus (12 file).
- `npm run build`: Compiled successfully.
- Browser: di 1024 px, lebar dokumen 1024 dengan Level 5. Di 375x812, tombol setinggi 44 px menempel di dasar layar.
  Lafal Arab tampil dengan "Scheherazade New" 36px.
