# Evaluasi pengenal suara

## Penyajian model

Tujuan: memutuskan apakah model Tilawa (`zipformer_a0w_ep1_a05.int8.onnx`, 69.246.033 byte, ±66 MiB) boleh disajikan
langsung dari URL release GitHub di produksi (ARCHITECTURE §7.3 pilihan 1), sehingga tidak membebani bandwidth Vercel.

Pengecekan (12 Desember 2026):

```
curl -sIL -H "Origin: https://example.vercel.app" https://github.com/yazinsai/tilawa/releases/download/zipformer-a0w-ep1-a0.5/zipformer_a0w_ep1_a05.int8.onnx
```

- Lompatan pertama: `github.com` membalas `302 Found` ke `release-assets.githubusercontent.com/...` (URL bertanda tangan,
  berumur ±1 jam). Respons ini juga tidak memuat `access-control-allow-origin`.
- Respons akhir: `HTTP/1.1 200 OK`, `Content-Length: 69246033`, `Content-Type: application/octet-stream`,
  `Server: Windows-Azure-Blob/1.0 Microsoft-HTTPAPI/2.0`, `Accept-Ranges: bytes`, `Via: 1.1 varnish`,
  `Content-Disposition: attachment; filename=zipformer_a0w_ep1_a05.int8.onnx`, `ETag`, `Last-Modified`, `x-ms-*`.
  **Tidak ada `access-control-allow-origin`** (dan tidak ada header CORS lain) walaupun permintaan membawa `Origin`.

Kesimpulan: `fetch` dari browser ke URL release GitHub akan diblokir CORS. Pilihan 1 tidak bisa dipakai.
**Perlu salinan Hugging Face (tugas pemilik, SETUP §5).**

Catatan: pengecekan ini memakai `HEAD` dengan `Origin` saja, bukan preflight `OPTIONS`. Karena respons `GET`/`HEAD` sudah
tanpa header CORS, `fetch` mode `cors` pasti gagal, jadi preflight tidak perlu dicek.

Sementara itu, untuk pengembangan lokal model disajikan dari `/models/...` (Next dev server) dengan
`Cache-Control: public, max-age=31536000, immutable`, `Content-Length: 69246033`, status 200.

## API Tilawa

Diperiksa 12 Desember 2026 (Task 3, rencana 1).

- `@tilawa/core` 2.4.0 (yang terpasang sebelumnya) **tidak bisa membaca model a0w**. Versi 1.0 ke atas mengganti engine,
  model (`tilawa-v3-*`, 37 token), dan inventori fonem. Kosakata 251 token model a0w, `forcedLogLik`, dan `freeLogLik`
  sudah dihapus (CHANGELOG 1.0.0-rc.0: "The 0.x models (`zipformer-a0w-ep1-a0.5` ...) are not used").
- Karena itu dependensi dikunci ke **`@tilawa/core` 0.4.0** (rilis yang menjadikan a0w model bawaan; MIT; diambil dari
  cache npm lokal). I/O model cocok persis dengan `DEFAULT_ZIPFORMER_IO`: input `x` [1, 61, 80] + 98 state cache,
  output `log_probs` [1, 12, 251], hop 48 frame fbank, satu frame keluaran = 40 ms, blank = id 250.
- Jalur yang dipakai (tanpa sesi tingkat tinggi `createZipformerSession`): `KaldiFbank` (fbank 80 dim, 25/10 ms)
  → `ZipformerRunner.create(ort, model, io)` (ort disuntikkan; EP otomatis `cpu` di Node dan `wasm` di web,
  `numThreads = 1` kalau belum diatur) → `FramePosteriors` → `forcedLogLik` (Viterbi CTC jalur yang memancarkan tepat
  token target) dan `freeLogLik` (jumlah log-prob terbaik per frame).
- Skor = `(forcedLogLik − freeLogLik) / jumlahToken`, ≤ 0, mendekati 0 kalau fonem target sama cocoknya dengan
  tebakan bebas model. Teks fonem → id token: `encodePhonemes` (pencocokan terpanjang; 42 karakter tunggal adalah token
  0–41, jadi string apa pun di atas alfabet itu bisa ditokenisasi).
- Setiap `encode` me-reset state runner, menambah 0,8 detik nol di ekor supaya semua frame audio asli keluar dari
  encoder streaming (sesi Tilawa memakai 2 detik), dan berjalan satu per satu (runner punya state).
- 0.4.0 **tidak punya teks → fonem** untuk teks bebas. Korpus fonem Qur'an-nya (`zipformer_quran.json`) tidak ikut
  paket. Lihat "Fonem level" untuk cara fonem dibuat.
- Kode: `src/lib/speech/scorer.ts` (`createScorer`, `scoreEncoded`, `isValidPhonemes`, `phonemeIds`).

### Telemetri dan jaringan

- 2.4.0 punya `dist/telemetry.js`: `createTilawa()` mengirim hitungan pemakaian anonim (sesi mulai/selesai, durasi,
  hostname aplikasi, versi, galat, install id acak) lewat `POST https://tilawa.dev/api/v1/telemetry`. Mati kalau
  `telemetry: false`, `TILAWA_TELEMETRY=0`, atau di Vitest/CI. Selain itu, `createTilawa` versi web secara bawaan
  mengunduh model, referensi, dan file WASM dari `https://tilawa.dev/`.
- 0.4.0 **tidak punya kode telemetri sama sekali**. Pencarian `fetch(`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, dan
  URL `http(s)://` di `dist/**/*.js` tidak menemukan apa pun. Model dibaca dari byte yang kita berikan.
- Scorer hanya memakai `KaldiFbank`, `ZipformerRunner`, `FramePosteriors`, `forcedLogLik`, `freeLogLik`, dan
  `encodePhonemes`. Tidak ada panggilan jaringan, dan audio, log-prob, serta skor tetap di perangkat.

## Fonem level

- Aksara fonem model a0w sama dengan inventori `muaalem-v3_2-phonemes` (skrip fonetik `quran-transcript`, riwayat
  Hafs): harakat ditulis, sukun tidak; syaddah = huruf digandakan; mad thabi'i `اا`/`ۥۥ`/`ۦۦ`, mad wajib/jaiz 4
  (`اااا`), ghunnah nun/mim bertasydid `ننننَ`/`ممممَ`, ikhfa `ںںں`, iqlab `۾۾۾`, qalqalah `ڇ`, ta marbuthah saat waqaf `ه`.
- Ayat Qur'an (Lv 5 Ayat Kursi, Lv 7 al-Ikhlas, al-Falaq, an-Nas) diambil dari `assets/ref-v2.json` milik
  `@tilawa/core` 2.4.0 (quran-transcript 0.6.4, MIT). Segmen al-Mu'awwidzat = satu ayat penuh (`p`). Segmen Ayat Kursi
  dipotong di tanda waqaf: kata pertama memakai bentuk ibtida, kata terakhir bentuk waqaf, sisanya bentuk washal.
- Dzikir non-Qur'an dirangkai tangan dari bentuk kata yang sama di ref-v2 (mis. سُبْحَانَ اللهِ 23:91, الْحَمْدُ لِلَّهِ
  1:2, لَا إِلَهَ إِلَّا اللَّهُ 37:35, لَهُ الْمُلْكُ ... قَدِيرٌ 64:1/5:120, أَسْتَغْفِرُ 12:98, اللَّهُمَّ 5:114,
  مِنَ النَّارِ 2:167, ذِي الْجَلَالِ وَالْإِكْرَامِ 55:78, خَلَقْتَنِي 7:12, بِذَنْبِهِ 29:40, فَاغْفِرْ لِي 28:16,
  يَغْفِرُ الذُّنُوبَ 3:135). Washal di dalam frasa, waqaf di akhir dan di tanda koma (mengikuti teks Latin).
- Harakat ha' dhamir mengikuti teks Arab di `levels.ts` (mis. وَحْدَهُ, فَإِنَّهُ tanpa shilah), karena teksnya tidak
  memberi tanda shilah.
- Lv 12 segmen 5 dan 6 (أَبُوءُ / وَأَبُوْءُ) diberi fonem yang sama (`ءَبُۥۥۥۥءُ`, mad wajib): sukun di atas wau pada
  segmen 6 hanya cara lain menandai mad, bukan bacaan berbeda.
- Teks Arab, Latin, dan arti tidak diubah (dicek dengan membandingkan `LEVELS` sebelum dan sesudah, tanpa `phonemes`).
- Tes: `src/content/levels.test.ts` memastikan semua fonem terisi, memakai alfabet model, dan lolos `isValidPhonemes`
  scorer asli.

## Ambang awal

`eval-audio/` belum berisi rekaman pemilik, jadi ambang awal memakai cadangan dari rencana dan **harus disetel di
Task 5**. Pengukuran dengan `onnxruntime-node` di laptop pengembang, model a0w int8, semua 54 frasa/segmen level:

| Masukan | Skor tertinggi di antara semua frasa | Lv 1 |
|---|---|---|
| Hening digital 0,5 s / 2 s / 8 s | −13,29 / −13,19 / −12,23 | −13,99 / −13,77 / −12,90 |
| Derau putih 2 s, amplitudo 0,05 / 0,1 / 0,3 / 0,5 (3 seed) | −10,57 / −9,90 / −8,24 / −5,77 | amp 0,1: −11,47; amp 0,3: −9,32 sampai −10,55; amp 0,5: −8,26 |
| Derau putih 4 s, amplitudo 0,05 / 0,1 / 0,3 / 0,5 (3 seed) | −9,36 / −8,35 / −6,00 / **−5,19** | |
| Derau putih 8 s, amplitudo 0,05 / 0,1 / 0,3 / 0,5 (3 seed) | −8,12 / −6,63 / −5,55 / −6,14 | amp 0,1: −8,48; amp 0,3: −5,75 |

- **`scoreThreshold = −4,0`.** Aturan cadangan "skor hening + 1,0" memberi −11,2 (atau −12,8 untuk Lv 1), tetapi derau
  putih biasa sudah mencapai −5,2 sampai −10,6, jadi ambang itu akan menghitung derau sebagai bacaan. Karena itu
  dipakai skor tertinggi hening **atau derau** (−5,19) + 1,0, dibulatkan ke atas menjadi −4,0.
- **`energyThreshold = 0,005`.** RMS hening digital = 0, × 3 = 0, jadi dipakai batas minimum 0,005 (setara derau putih
  amplitudo ±0,009). RMS hening mic sungguhan belum diukur.
- Catatan untuk Task 4–5: skor derau naik kalau ucapan makin panjang (derau 8 s lebih tinggi dari 2 s pada amplitudo
  0,1), karena jalur paksa punya lebih banyak frame untuk menaruh token. Skor ucapan panjang dan pendek mungkin perlu
  ambang atau normalisasi berbeda.
- Perbaikan Task 5: `Counter` dulu menggabung pengulangan dengan spasi, padahal spasi bukan token model (`invalid phonemes`); kini digabung tanpa spasi.
- Waktu `encode` di Node (CPU, int8): ±0,3–1 s untuk 0,5–2 s audio dan ±2–2,6 s untuk 8 s audio. Muat model ±6–7 s.
  Kecepatan di browser (WASM 1 thread) belum diukur.

## Hasil

**Status: gerbang akurasi menunggu rekaman pemilik.** `eval-audio/` belum ada, jadi `scoreThreshold`,
`energyThreshold`, `minSilenceMs`, dan `minMsPerRep` masih nilai awal (lihat "Ambang awal") dan belum diuji pada suara
manusia sungguhan. Script evaluasi sudah siap (`scripts/eval-recognizer.ts`).

Langkah untuk pemilik (atau agen berikutnya):

1. Siapkan `eval-audio/` (tidak ikut git). Isi dengan rekaman WAV mono 16 kHz, 44,1 kHz, atau 48 kHz. File 44,1/48 kHz
   di-resample dengan `Resampler` yang sama seperti di browser, jadi gerbang mengukur jalur yang dipakai pemain.
   Format lain dikonversi dengan `ffmpeg -i in.ext -ac 1 -ar 16000 out.wav`.
2. Buat `eval-audio/labels.json`, satu entri per file:
   `[{ "file": "lv1-a.wav", "levelId": 1, "stepId": "lv1-tasbih", "count": 33 }, ...]`. Sertakan beberapa klip obrolan
   atau bunyi latar dengan `"count": 0`.
3. Jalankan `npm run eval:speech`. Script mencetak tabel per level dan menulis ulang blok di bawah ini.
4. Setel `scoreThreshold`, `energyThreshold`, `minSilenceMs`, dan `minMsPerRep` (di `src/lib/speech/config.ts` dan
   `src/content/levels.ts`), ulangi langkah 3 sampai rata-rata **dikenali ≥ 90% dan salah hitung ≤ 5%**.
5. Gerbang: kalau target belum tercapai tetapi **dikenali ≥ 75% dan salah hitung ≤ 10%**, lanjut dan catat level yang
   lemah. Kalau di bawah batas itu, berhenti dan laporkan angka per level ke pemilik.

Hal yang perlu dicek saat menyetel:

- Skor derau naik seiring panjang ucapan, jadi pertimbangkan ambang yang bergantung panjang ucapan.
- `scoreThreshold` −4,0 saat ini hanya berasal dari hening dan derau putih, belum dari suara sungguhan.
- Batas bawah `energyThreshold` 0,005 berasal dari hening digital, bukan derau mic sungguhan.
- Hit per klip dibatasi `repeat` pada step, jadi salah hitung hanya terlihat sampai batas itu.
- **Jeda alami di koma.** Sertakan klip Lv3 (tahlil), Lv8, dan Lv20 yang dibaca dengan berhenti sejenak di setiap koma,
  dan Ayat Kursi (Lv5) dengan tempo tartil. Ini menguji penggabungan ucapan (`maxJoinGapMs` 1,5 detik) dan batas
  ucapan per step (`msPerPhoneme` 150 ms). Kalau jeda pembaca lebih panjang dari 1,5 detik, naikkan `maxJoinGapMs`;
  kalau salah hitung naik karena gabungan, turunkan.
- Gabungan ucapan dan ucapan panjang (sampai ±20 detik di Lv8) memberi jalur paksa lebih banyak frame, jadi skor derau
  bisa naik. Cek klip `count: 0` yang panjang untuk level-level itu.

Resampler (12 Desember 2026, Task perbaikan akhir): FIR windowed-sinc Blackman, 64 tap di 48 kHz (60 di 44,1 kHz),
cutoff 7,2 kHz. Redaman nada 1 detik skala penuh setelah resample ke 16 kHz:

| Nada | 1 kHz | 5 kHz | 6 kHz | 7 kHz | 8 kHz | 9 kHz | 10 kHz | 12 kHz |
|---|---|---|---|---|---|---|---|---|
| 48 kHz | 0,0 dB | 0,0 dB | −0,3 dB | −4,3 dB | −16,2 dB | −55,1 dB | −78,7 dB | −91,8 dB |
| 44,1 kHz | 0,0 dB | 0,0 dB | −0,3 dB | −4,3 dB | −24,3 dB | −57,5 dB | −76,9 dB | −119,6 dB |

Filter kotak sebelumnya hanya meredam 9 kHz −4,6 dB dan 12 kHz −9,5 dB (terlipat ke pita ucapan). Biaya: ±11–16 ms CPU
per detik audio di Node.

<!-- eval:begin -->
Belum dijalankan pada rekaman.
<!-- eval:end -->

## Uji manual (pemilik)

Pipeline browser (Task 6) sudah dicek otomatis: tes unit, lint, build, dan halaman `/dev/recognizer` di browser
dengan mic palsu (nada sinus). Hasilnya: worker terbentuk, model diunduh lalu tersimpan di Cache Storage
(`tilawa-model-v1`, 69.246.033 byte), ORT termuat, state menjadi "Mendengarkan", bar RMS bergerak (0,212 untuk sinus
amplitudo 0,3), Jeda mematikan mic, izin ditolak dan track berakhir menampilkan "Izin mikrofon ditolak". Dari cache,
Mulai sampai "Mendengarkan" butuh ±7,7 detik (membaca 69 MB + membuat sesi ORT). Yang belum bisa dicek agen karena
butuh suara manusia:

- [ ] **Desktop Chrome, hitungan pendek.** `npm run dev` → buka `http://localhost:3000/dev/recognizer` → Level 1
  → Mulai → izinkan mic → baca "Subhanallah" 5 kali dengan jeda singkat. Harapan: hitungan 5 / 33. Catat kalau ada
  bacaan yang terlewat atau terhitung dobel.
- [ ] **Desktop Chrome, bacaan panjang.** Level 5 (Ayat Kursi) → Mulai → baca per penggalan sesuai teks "Penggalan
  berikutnya". Harapan: penggalan maju berurutan sampai "semua penggalan sudah terbaca".
- [ ] **Jeda dan lanjut.** Saat hitungan di tengah, tekan Jeda (ikon mic di tab browser hilang), lalu Mulai lagi.
  Harapan: hitungan berlanjut dari angka terakhir.
- [ ] **Tab disembunyikan.** Saat mendengarkan, pindah ke tab lain. Harapan: ikon mic hilang dan status menjadi "Jeda".
- [ ] **Obrolan dan bunyi latar.** Bicara hal lain atau putar suara latar selama ±30 detik. Harapan: hitungan tidak naik.
- [ ] **Jaringan.** DevTools → Network (centang "Preserve log"), lalu Mulai dan baca beberapa kali. Harapan: tidak ada
  request selama mendengarkan, selain unduhan model pertama (`/models/...onnx`) dan berkas `/ort/` saat memuat.
- [ ] **Izin ditolak.** Blokir mic lewat ikon gembok, muat ulang, tekan Mulai. Harapan: muncul teks cara mengizinkan
  mic, tanpa crash.
- [ ] **Tahlil dengan jeda alami.** Level 3 → langkah 2 (tahlil) → baca sekali dengan berhenti sejenak di setiap koma,
  seperti membaca biasa. Harapan: terhitung 1 / 1 setelah potongan terakhir.
- [ ] **Lv20 di HP, ±20 kali.** Level 20 → baca ±20 kali berturut-turut di HP sambil memperhatikan hitungan.
  Harapan: hitungan tidak makin tertinggal dari bacaan. Catat berapa detik keterlambatannya di akhir (antrean encode
  belum punya backpressure).
- [ ] **HP Android.** `npm run dev -- --experimental-https` → buka alamat `https://<IP-komputer>:3000/dev/recognizer`
  dari HP di jaringan yang sama (terima peringatan sertifikat) → Level 1 → baca 5 kali. Harapan: hitungan berjalan.

Catat hasil (lulus/gagal dan catatan singkat per butir) di bawah ini.

Hasil uji manual: belum dijalankan.

## Catatan untuk Rencana 2

Status per Rencana 2 Task 4 (rinciannya di ARCHITECTURE §7.1):

- **Sudah ditangani.** Batasi frekuensi pesan `level` dan `progress` (throttle) sebelum dipakai layar game.
  `progress` paling sering 200 ms ditambah pesan terakhir saat `loaded === total`; `level` paling sering 100 ms.
- **Sudah ditangani (Rencana 2 Task 6 dan 8).** Layar game menyaring kejadian `hit`/`segment`/`step-done`
  berdasarkan `stepId` langkah yang sedang tampil: reducer `playReducer` (`src/lib/game/play-machine.ts`) mengabaikan
  kejadian dengan `stepId` lain, juga yang tiba sebelum React sempat render ulang (halaman debug sudah melakukannya).
- **Sudah ditangani.** `start()` kedua saat getUserMedia masih berjalan diabaikan klien. Kalau layar game bisa
  berganti step di saat itu, simpan argumen terakhir sebagai pending. Sekarang argumen `start()` terakhir dipakai begitu
  mic menyala.
- **Sudah ditangani.** Tambah state "mic-lost" yang berbeda dari `denied` untuk perangkat dicabut atau interupsi iOS
  (sekarang keduanya menjadi `denied`). Track yang berakhir setelah mic menyala kini menjadi `mic-lost`; izin yang
  ditolak saat getUserMedia tetap `denied`.
- **Sudah ditangani.** Antrean encode belum punya backpressure. Kalau HP lebih lambat dari bacaan (misalnya Lv20 dengan
  gabungan ucapan), antrean memanjang dan hitungan tertinggal. Pertimbangkan membuang ucapan lama atau membatasi
  percobaan gabungan. Sekarang paling banyak `maxQueuedUtterances` (3) ucapan menunggu; yang tertua dibuang, dan
  gabungan hanya dicoba saat antrean kosong. Dampaknya pada hitungan di HP lambat belum diukur.
