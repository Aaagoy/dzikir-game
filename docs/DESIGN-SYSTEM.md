# Design System

Dokumen induk: [docs/superpowers/specs/2026-12-12-game-dzikir-design.md](superpowers/specs/2026-12-12-game-dzikir-design.md).
Mockup awal ketiga gaya (referensi suasana, bukan desain final): `.superpowers/brainstorm/1583-1797034517/content/gaya-visual.html`.

## 1. Prinsip

1. **Khusyuk dulu, baru seru.** Lafal dzikir selalu jadi elemen terbesar dan paling jelas di layar main.
   Hiasan tidak boleh bersaing dengannya.
2. **Satu sistem, tiga suasana.** Tata letak, komponen, dan ukuran sama di semua tema. Yang berganti hanya token
   (warna, bentuk sudut, bayangan, font judul, ilustrasi).
3. **Tenang dalam gerak.** Gerakan menandai kemajuan (karakter maju, hitungan naik), bukan sekadar hiasan.
4. **Terbaca untuk semua.** Kontras WCAG AA, teks fungsional minimal 12 px, dan lafal Arab minimal 36 px di layar main.
5. **HP lebih dulu, nyaman di laptop.** Rancang untuk lebar 360–430 px dulu. Dari `lg` (1024 px) halaman memakai
   lebar laptop (§6a): header satu baris, peta dan profil dua kolom, teks dalam ukuran baca.

## 2. Tema

| Tema | Suasana | Karakter | Penanda finis |
|---|---|---|---|
| **Langit Fajar** (`fajar`) | Langit pagi peach ke toska, ilustrasi datar, awan lembut | Pesawat kertas | Siluet masjid |
| **Malam Berbintang** (`malam`) | Biru tua, bintang, bulan sabit, aksen emas lentera, pola geometris samar | Pesawat dengan jejak cahaya emas | Bintang |
| **Arcade Pixel** (`arcade`) | Retro pixel, warna cerah, garis tepi tebal, bayangan kotak | Pesawat pixel | Bendera finis |

Mode **Otomatis** (default) memakai `fajar` pada 04.30–17.59 dan `malam` pada 18.00–04.29, menurut jam HP.
`arcade` punya varian `day` dan `night` yang juga mengikuti jam HP.
Karakter sengaja berupa benda, bukan makhluk bernyawa.

## 3. Token warna

Ditulis sebagai CSS variables di `src/app/globals.css`, dan dipetakan ke Tailwind 4 lewat `@theme inline`
(misalnya `bg-surface`, `text-ink`, `text-accent`). Komponen **hanya** boleh memakai token, tidak boleh memakai hex langsung.
Satu pengecualian: logo "G" Google di tombol Google memakai warna aslinya, dari file statis `public/brand/google-g.svg`
(tanda merek, bukan warna tema).

| Token | Fajar | Malam | Arcade · day | Arcade · night |
|---|---|---|---|---|
| `--sky-top` | `#FDE4CF` | `#2B3A6B` | `#5EC8F2` | `#1B2A6B` |
| `--sky-mid` | `#F9C9A8` | `#141C3A` | `#5EC8F2` | `#1B2A6B` |
| `--sky-bottom` | `#BFE3E0` | `#0B1026` | `#5EC8F2` | `#1B2A6B` |
| `--ground` | (tidak ada) | (tidak ada) | `#6BD06B` | `#2F6B3A` |
| `--surface` | `#FFF8F0` | `#18214A` | `#FFFFFF` | `#10163A` |
| `--surface-border` | `#EAD9C8` | `#2E3A6E` | `#1D1D1D` | `#000000` |
| `--ink` (teks utama) | `#33313F` | `#F4E7C5` | `#1D1D1D` | `#FFFFFF` |
| `--ink-muted` | `#54505F` | `#C9BFA5` | `#3A3A3A` | `#D0D4F0` |
| `--accent` | `#A03E27` | `#F6D98B` | `#FFE14D` | `#FFE14D` |
| `--on-accent` | `#FFFFFF` | `#1A1530` | `#1D1D1D` | `#1D1D1D` |
| `--track` | `#F3E3D6` | `#2A3566` | `#1D1D1D` | `#000000` |
| `--track-fill` | `#D2643F` | `#E2B85C` | `#FFE14D` | `#FFE14D` |
| `--success` | `#2F7D5B` | `#7BD3A8` | `#1F883A` | `#7BE38F` |
| `--danger` | `#B42318` | `#FF8A80` | `#C62828` | `#FF8A80` |
| `--focus-ring` | `#33313F` | `#F6D98B` | `#1D1D1D` | `#FFE14D` |
| `--scrim` | `rgb(51 49 63 / .45)` | `rgb(5 8 20 / .6)` | `rgb(29 29 29 / .45)` | `rgb(0 0 0 / .6)` |

`--scrim` adalah latar gelap di belakang dialog (`::backdrop`). Nilainya selalu gelap di semua tema, dan di `globals.css`
ditulis langsung per tema pada `dialog::backdrop` karena sebagian browser tidak mewariskan CSS variable ke `::backdrop`.

Hasil cek kontras (rasio WCAG):
- **Fajar:** ink di atas langit 8,4–10,4; ink-muted di atas langit 5,2; accent di atas surface 5,1+; putih di atas accent 6,5.
  Accent di atas langit hanya 4,3–4,8, jadi **teks accent berukuran kecil hanya boleh di atas `--surface`**. Di atas langit,
  accent hanya untuk teks besar (≥ 24 px tebal) seperti angka hitungan.
- **Malam:** semua pasangan lulus AA (≥ 4,5). Ink di atas langit 8,9–15,3; ink-muted di atas langit 6,0–10,3; ink di atas
  surface 12,6; ink-muted di atas surface 8,5; accent di atas surface 11,2; on-accent di atas accent 12,8; success di atas
  surface 8,7; danger di atas surface 6,8 dan di atas langit 4,8–8,2.
- **Arcade:** ink di atas langit siang 8,9. **Angka hitungan di Arcade siang memakai `--ink`, bukan putih** (putih hanya 1,9).
  Success siang `#1F883A` di atas surface putih 4,52 (sebelumnya `#1F8A3B` hanya 4,41, jadi digelapkan sedikit dengan hue yang sama).

Setiap perubahan token wajib dicek ulang kontrasnya.

## 4. Tipografi

| Peran | Font | Catatan |
|---|---|---|
| UI dan teks | **Plus Jakarta Sans** | `next/font/google`, OFL |
| Lafal Arab | **Scheherazade New** | OFL, jelas untuk harakat lengkap. `lang="ar" dir="rtl"` |
| Judul di tema Arcade | **Silkscreen** | Hanya untuk judul dan HUD. Teks panjang tetap memakai Plus Jakarta Sans |

Skala (px): `12 · 14 · 16 · 20 · 24 · 32 · 40`. Lafal Arab: `36` (kartu), `44` (layar main, default), `56` (layar lebar).
Tinggi baris Arab 1,6 supaya harakat tidak bertabrakan. Minimal 12 px untuk teks fungsional apa pun.

## 5. Bentuk, jarak, bayangan

| Token | Fajar | Malam | Arcade |
|---|---|---|---|
| `--radius-card` | 20 px | 16 px | 0 |
| `--radius-control` | 999 px (pil) | 12 px | 0 |
| `--border-width` | 1 px | 1 px | 3 px |
| `--shadow-card` | `0 6px 20px rgb(51 49 63 / .10)` | `0 6px 20px rgb(0 0 0 / .35)` | `4px 4px 0 var(--surface-border)` |

Jarak berbasis 4 px (skala bawaan Tailwind). Area sentuh minimal 44×44 px.
Efek cahaya (glow) **hanya** boleh di tema Malam untuk jejak pesawat dan isi garis progres. Ini bagian dari konsep tema,
bukan hiasan umum.

## 6. Tata letak layar main

```
┌──────────────────────────────┐
│ ← Lv 1 · Subhanallah   🔥 4  │  HUD: kembali, judul level, streak
│                              │
│   (langit + hiasan tema)     │
│                              │
│  ✈ ━━━━━━━━━░░░░░░░░░░  🏁   │  Lintasan: karakter di atas garis progres
│                              │
│        سُبْحَانَ اللّٰهِ          │  Lafal Arab 44 px (penggalan aktif disorot)
│         Subhanallah          │  Latin 16 px
│       Maha Suci Allah        │  Arti 14 px, ink-muted
│                              │
│           12 / 33            │  Hitungan 40 px tebal, aria-live
│   [ ● Mendengarkan… ] [ ❚❚ ] │  Indikator mic (bergetar ikut rms) + jeda
└──────────────────────────────┘
```

- Level multi-bagian: di atas lafal ada label bagian ("Bagian 2 dari 2 · Tahlil penyempurna").
- Bacaan panjang: semua penggalan tampil dalam daftar yang bisa digulir. Penggalan aktif berwarna `--ink`,
  yang sudah lewat diberi centang, dan yang belum berwarna `--ink-muted`.

## 6a. Lebar halaman (HP dan laptop)

Token di `globals.css` (`@theme`): `max-w-phone` 30rem (480 px), `max-w-read` 42rem (672 px, sekitar 70 karakter teks
setelah padding), `max-w-app` 72rem (1152 px). Breakpoint: `md` 768 px dan `lg` 1024 px.

| Halaman | HP | Laptop |
|---|---|---|
| Header (`HUD` + `SiteNav`) | judul di baris pertama, `SiteNav` ubin 56 px di baris kedua | satu baris selebar `max-w-app`: kembali, judul, tautan navigasi (ikon + label, 44 px), streak |
| Beranda | bilah atas (nama + `HomeAccountLinks`), satu kolom: judul, dua paragraf, "Main sekarang" + kalimat batas tamu, pratinjau layar main ringkas (lafal 40 px, hitungan 32 px), janji privasi | bilah atas sama; dua kolom dari `lg`: judul, teks, "Main sekarang", janji privasi di kiri, pratinjau layar main (Lv 1 dari isi level, lafal 56 px, hitungan) di kanan; "Pilih tema" empat kolom di bawahnya. Pratinjau tanpa pil "Mendengarkan…", supaya tidak terlihat seperti mic menyala sebelum diizinkan |
| Peta level | satu kolom | dua kolom koran dari `md` (Bab 1–2 lalu 3–4), tanpa celah di bawah bab yang pendek |
| Layar main | satu kolom | lintasan dan bacaan di `max-w-read`, lafal 56 px dari `lg`, tombol tetap di kolom `max-w-phone` |
| Leaderboard, Tentang, Privasi | satu kolom | `max-w-read` di tengah |
| Profil | satu kolom | dua kolom dari `lg` (identitas, statistik, leaderboard; lalu tema, suara, password, akun), urutan DOM sama |
| Formulir akun (daftar, masuk, lupa password, lengkapi profil) | satu kolom | tetap `max-w-phone` di tengah, di bawah header selebar laptop |

## 7. Komponen

| Komponen | Keadaan / varian | Catatan |
|---|---|---|
| `Button` | primary (accent), secondary (surface), ghost, danger (`--danger`, teks `--surface`; hanya untuk langkah terakhir yang tidak bisa dibatalkan, misalnya "Hapus akun permanen"); disabled; loading | Arcade: sudut 0, border 3 px, bayangan kotak yang "turun" saat ditekan. Loading memakai `aria-disabled` + `aria-busy` (bukan `disabled`), jadi fokus tidak hilang dan klik/Enter diabaikan |
| `Card` | default, highlighted | |
| `TextField` | normal, hint, error | Label selalu terlihat. Galat di bawah field (`role="alert"`, ditautkan lewat `aria-describedby` sebelum hint), `aria-invalid`, border `--danger`. Hanya di atas `--surface`. Tinggi minimal 44 px. Border input memakai `--ink-muted` di semua tema, karena `--surface-border` (hitam) hampir tidak terlihat di atas surface Arcade malam |
| `HUD` | dengan/tanpa streak, dengan/tanpa `nav` | Streak memakai ikon api SVG, bukan emoji; tidak tampil sebelum level pertama selesai (`badgeStreak`). Judul 16 px di HP, 24 px dari `lg`. `nav` (SiteNav) di baris kedua di HP, sebaris dengan judul dari `lg` |
| `LevelMap` / `LevelNode` | locked (gembok), open, completed (centang + ikon buku funfact), current (berdenyut pelan) | Dikelompokkan per bab, dengan judul bab. Di atasnya kartu `highlighted` ke level berikutnya ("Mulai dari sini" / "Lanjut main" + tombol "Main"), atau `TrialGate` "trial-done" untuk tamu yang selesai masa coba. Level tamu setelah masa coba: judul saja (teks kecil `--ink-muted`, tanpa gembok per baris) dan satu tombol secondary "Daftar, buka N level" per bab. Judul level boleh dua baris |
| `StartHint` | dengan/tanpa catatan mikrofon | Di atas Mulai sebelum level dimulai: cara membaca dan jumlahnya dari data level. Catatan izin mikrofon (ikon perisai) hanya selama situs belum memegang izin (Permissions API; tidak diketahui = tampil) |
| `ProgressTrack` + `Character` | per tema | Karakter maju `index / total` dari lebar lintasan |
| `DzikirDisplay` | single, multi-step, segmented | |
| `Counter` | normal, selesai | `aria-live="polite"`, diumumkan tiap 1 bacaan untuk target ≤ 33, dan tiap 10 untuk target lebih besar |
| `MicIndicator` | idle, downloading ("Memuat pengenal suara…" + persen), loading-model, listening (ikut rms), paused, denied, mic-lost, unsupported, error | Teks status selalu ada, bukan cuma warna |
| `FirstLoadNotice` | tampil dari Mulai sampai mendengarkan, hanya saat model belum di cache | "Mohon bersabar": pertama kali main butuh waktu memuat agak lama, berikutnya lebih cepat. Garis progres ikut unduhan (dekoratif; persen ada di `MicIndicator`). Tanpa ukuran unduhan |
| `FunfactCard` | normal, dengan catatan "target game" | Isi: judul, faedah, rujukan (kecil), tombol lanjut/ulangi |
| `TrialGate` | ajakan daftar setelah Lv 3 / di atas peta setelah masa coba ("trial-done", tanpa "Nanti saja") / di Lv 4 | "Progres kamu ikut tersimpan" |
| `ThemePicker` | 4 pilihan dengan pratinjau mini | Tamu juga bisa |
| `Avatar` | foto, default (inisial di atas warna tema) | Inisial = huruf pertama nickname, `--on-accent` di atas `--accent`; tanpa nickname: ikon orang. Bentuk ikut `--radius-control` (bulat di Fajar, sudut membulat di Malam, kotak di Arcade). Foto memakai `alt="Foto profil {nickname}"`, inisial `aria-hidden` karena nickname selalu tampil di sebelahnya. Foto hanya untuk profil milik sendiri |
| `CooldownButton` | aktif, terkunci + tanggal tersedia | Terkunci: `aria-disabled` (tetap bisa difokus, klik diabaikan) dan di bawahnya "Bisa diganti lagi pada {tanggal}" yang ditautkan lewat `aria-describedby`. Kalau server menjawab `COOLDOWN`, pesan server yang dipakai |
| `LeaderboardRow` | biasa, "kamu", top 3 | Peringkat, avatar inisial (tanpa foto), nickname, total bacaan kecil di bawahnya (penentu kalau seri), dan streak (ikon api, angka, "hari"). Top 3 (hanya kalau streak yang tampil > 0): lencana peringkat bergaris + ikon penghargaan. "Kamu": label "Kamu" (`--on-accent` di atas `--accent`) + latar `--accent` tipis. Jadi tidak hanya dibedakan warna. Pembaca layar mendengar "Peringkat N", nickname, "Streak N hari", dan total bacaan |
| `SiteNav` | item aktif (`aria-current="page"`), biasa | Lewat prop `nav` di HUD: di bawah judul di HP, sebaris dari `lg` (ikon dan label sebaris, tinggi 44 px). Di peta, leaderboard, profil, dan Tentang: Peta, Leaderboard, Profil (tamu: Daftar), Tentang. Ikon + label teks, tinggi 56 px; item aktif berupa ubin `--surface` dengan bayangan kartu. Kolom Leaderboard lebih lebar supaya labelnya satu baris di 360 px. Hanya memakai `useAuth`, tanpa Firestore; slot akun dikosongkan sampai status login diketahui |
| `HomeAccountLinks` | tamu dan belum diketahui: "Masuk" (ghost) + "Daftar" (secondary); terdaftar: "Profil" | Di bilah atas beranda. Langsung tampil, tidak menunggu login tamu lewat jaringan; berganti ke "Profil" begitu pemain terdaftar diketahui. Hanya `useAuth`, tanpa Firestore |
| Tombol Google | "Daftar dengan Google" / "Masuk dengan Google" (secondary) | Dengan logo "G" Google dalam warna aslinya, dari `public/brand/google-g.svg` (tanda merek, satu-satunya warna di luar token) |
| `Toast` | info, sukses, error | |
| Saklar "Suara finis" | layar selesai (tombol ghost kecil, `role="switch"`, ikon speaker + "Nyala"/"Mati"), profil (saklar seperti "Sembunyikan aku") | Status tidak hanya lewat warna: ikon dan kata berganti. Tersimpan di browser saja |
| `ReadPageFrame` | /tentang, /privasi | Halaman baca: HUD (kembali ke beranda), teks di atas langit dalam kolom `max-w-read`, judul bagian `text-xl`, tautan bergaris bawah. Data berulang (daftar level per bab) di atas `Card`; teks biasa tidak dibungkus kartu |

## 8. Gerak

| Momen | Animasi | Durasi |
|---|---|---|
| Bacaan dikenali | Karakter maju dengan spring, hitungan "naik" sedikit, getar 15 ms | 300 ms |
| Penggalan selesai | Centang muncul, sorotan pindah ke penggalan berikutnya | 250 ms |
| Finis | Karakter melewati penanda finis, lalu kartu funfact muncul dari bawah | 600 ms + 300 ms |
| Ganti tema (Otomatis) | Crossfade warna langit | 1.200 ms |
| Level baru terbuka | Gembok terbuka di peta | 400 ms |

Kalau `prefers-reduced-motion: reduce`: tanpa perpindahan dan pantulan. Karakter langsung pindah posisi, dan
crossfade dipersingkat menjadi 150 ms. Getar tetap ada.

## 9. Aksesibilitas

- Lafal Arab memakai `lang="ar" dir="rtl"`. Latin dan arti selalu ditampilkan.
- Fokus keyboard terlihat (`--focus-ring`, 2 px, offset 2 px).
- Semua status mic punya teks. Warna tidak pernah jadi satu-satunya penanda.
- Ikon hiasan memakai `aria-hidden`. Ikon yang berfungsi sebagai tombol diberi label.
- Halaman bisa diperbesar sampai 200% tanpa terpotong.

## 10. Aset

- Ilustrasi dan ikon berupa SVG (inline atau `public/illustrations/<tema>/`), bukan emoji.
- Setiap tema butuh: karakter, penanda finis, hiasan langit (awan, bintang/bulan, awan pixel), dan latar peta level.
- Ikon UI: satu set ikon garis yang konsisten (misalnya Lucide, lisensi ISC).
- Gaya pixel dibuat dengan SVG `shape-rendering="crispEdges"`, tidak memakai gambar raster yang diperbesar.
