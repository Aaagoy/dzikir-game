# Rencana 1: Fondasi & Pengenal Suara — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Proyek Next.js yang sudah berdiri, berisi 20 level, dan punya pengenal suara di browser yang menghitung bacaan
dzikir dengan akurasi terukur. Hasilnya bisa dicoba lewat halaman debug `/dev/recognizer`.

**Architecture:** Isi level berupa data TypeScript di repo. Pengenal suara dibagi jadi tiga lapis yang bisa dites
terpisah: `scorer` (Tilawa + ORT, jalan di Node dan di browser), `segmenter` + `counter` (logika murni), dan
`worker` + `recorder` (khusus browser). Akurasi diukur dengan script evaluasi lokal memakai rekaman di `eval-audio/`.

**Tech Stack:** Next.js (App Router) + TypeScript strict, Tailwind CSS 4, ESLint, Vitest, `@tilawa/core`,
`onnxruntime-web` / `onnxruntime-node`, `wasm-feature-detect`, `wavefile`, `tsx`.

**Spec:** `docs/superpowers/specs/2026-12-12-game-dzikir-design.md` (+ `docs/ARCHITECTURE.md` §4 dan §7,
`docs/riset/2026-12-12-dalil-level-chathpt.md`). Baca juga `AGENTS.md`.

## Global Constraints

- **Git:** repo sudah ada (branch fitur `rencana-1-fondasi-pengenal-suara`). Jangan `git init`. Langkah "Checkpoint"
  di setiap task = `git add` file task itu, lalu `git commit` dengan **pesan berbahasa Indonesia** (mis.
  `fitur: isi 20 level dzikir beserta tes integritas`) **tanpa baris Co-Authored-By atau atribusi AI**. Jangan push.
  `create-next-app` dijalankan dengan `--disable-git`.
- Task 1 juga menambahkan `.gitignore` dan melepas dari pelacakan (`git rm --cached`) file sesi yang terlanjur
  ter-commit: `.superpowers/brainstorm/.last-port`, `.last-token`, `*/state/*`, dan `.impeccable/hook.cache.json`.
  Mockup `gaya-visual.html` tetap dilacak.
- Audio tidak boleh keluar dari perangkat: tidak ada `fetch`/`XMLHttpRequest`/`sendBeacon`/log yang membawa PCM,
  fitur audio, transkrip, atau skor. Yang keluar dari worker hanya `hit`, `segment`, `level`, `progress`, `ready`, dan `error`.
- Teks keagamaan (Arab, arti, faedah, rujukan) hanya dari file riset. Ayat Al-Qur'an dari Qur'an Kemenag. Arti yang
  belum ada di naskah ditandai `// TODO cek ChatHPT`.
- Sumber Tilawa: npm `@tilawa/core`. Model: `https://github.com/yazinsai/tilawa/releases/download/zipformer-a0w-ep1-a0.5/zipformer_a0w_ep1_a05.int8.onnx`.
- ORT di browser: WASM, `numThreads = 1`, file WASM disajikan dari `/ort/`.
- `public/models/`, `public/ort/`, dan `eval-audio/` masuk `.gitignore` dan tidak pernah di-commit. Jangan mengunduh audio dari YouTube.
- Kode dalam bahasa Inggris. Teks untuk pemain dalam bahasa Indonesia.
- Setiap task selesai hanya kalau `npm run lint`, `npm test`, dan `npm run build` lulus.

## Review Focus

1. **Izin mic ditolak, atau dicabut di tengah level** → status `denied` dengan teks cara mengizinkan, tanpa crash. (Task 6, tes `engine-client`.)
2. **Tab disembunyikan atau HP terkunci saat level berjalan** → mic dimatikan dan buffer worker dikosongkan. (Task 6, tes `recorder`.)
3. **Unduhan model terputus** → model setengah jadi tidak boleh masuk cache, dan percobaan berikutnya mengunduh ulang. (Task 6, tes `model-cache`.)
4. **Obrolan, batuk, atau bunyi latar** → tidak dihitung sebagai bacaan. (Task 4, tes counter skor rendah; Task 5, klip `count: 0`.)
5. **Hitungan melebihi target, atau satu ucapan sangat panjang** → hitungan berhenti di target, dan ucapan lebih dari `maxUtteranceMs` dipotong paksa. (Task 4.)

## Struktur file (Rencana 1)

```
src/content/types.ts              Tipe Level, LevelStep, Segment
src/content/levels.ts             20 level
src/content/levels.test.ts
src/lib/speech/config.ts          Parameter pengenal (ambang, VAD) — disetel di Task 5
src/lib/speech/scorer.ts          Pembungkus Tilawa: encode + score
src/lib/speech/scorer.test.ts
src/lib/speech/segmenter.ts       VAD energi → ucapan
src/lib/speech/segmenter.test.ts
src/lib/speech/counter.ts         Ucapan → hit/segment sesuai step
src/lib/speech/counter.test.ts
src/lib/speech/model-cache.ts     Unduh + Cache Storage + progress
src/lib/speech/model-cache.test.ts
src/lib/speech/support.ts         Cek SIMD / AudioWorklet / getUserMedia
src/lib/speech/recorder.ts        getUserMedia + AudioWorklet + visibilitychange
src/lib/speech/recorder.test.ts
src/lib/speech/engine-client.ts   Orkestrasi worker + recorder → MicState
src/lib/speech/engine-client.test.ts
src/lib/speech/protocol.ts        Tipe pesan worker
src/workers/recognizer.worker.ts
public/audio-worklet/capture.js
src/app/dev/recognizer/page.tsx   Halaman debug (404 di produksi)
scripts/copy-ort.mjs
scripts/download-model.mjs
scripts/eval-recognizer.ts
scripts/lib/read-wav.ts
docs/riset/evaluasi-pengenal-suara.md   (ditulis oleh Task 5)
```

---

### Task 1: Membuat proyek + isi 20 level

**Files:**
- Create: proyek Next.js di root `projek-jariyah` (`package.json`, `src/app/*`, `eslint.config.mjs`, `tsconfig.json`, dll.)
- Create: `vitest.config.ts`, `.gitignore`, `.env.example`
- Create: `src/content/types.ts`, `src/content/levels.ts`
- Test: `src/content/levels.test.ts`

**Interfaces:**
- Produces: tipe sesuai ARCHITECTURE §4, persis:
  `Segment { arabic; latin; phonemes }`, `LevelStep { id; arabic; latin; meaning; repeat; phonemes?; segments?; minMsPerRep }`,
  `Level { id; chapter; title; trial; timeHint; steps; targetIsGameOnly; funfact: { body; references; note? } }`.
- Produces: `export const LEVELS: readonly Level[]`, `getLevel(id: number): Level | undefined`,
  `levelTotalReadings(level: Level): number` (jumlah `repeat`; step bersegmen dihitung `segments.length`).

- [ ] **Step 1: Buat proyek tanpa git, lalu pindahkan ke root**

Run (dari folder induk `PELATIHAN FSD`):
`npx create-next-app@latest jariyah-tmp --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --disable-git`
Lalu salin isi `jariyah-tmp/` ke `projek-jariyah/` tanpa menimpa `docs/`, `AGENTS.md`, `CLAUDE.md`, `.superpowers/`,
dan `.impeccable/`, kemudian hapus `jariyah-tmp/`.
Expected: `projek-jariyah/package.json` ada, dan tidak ada folder `.git` di `projek-jariyah/`.

- [ ] **Step 2: Pasang dependensi dan atur Vitest**

`npm i @tilawa/core onnxruntime-web wasm-feature-detect` dan
`npm i -D vitest jsdom @vitejs/plugin-react vite-tsconfig-paths onnxruntime-node wavefile tsx`.
Di `package.json`: `"test": "vitest run"`, `"lint": "eslint ."`. `vitest.config.ts` memakai plugin react +
tsconfig-paths, environment `node` (file `*.dom.test.ts(x)` memakai `jsdom`). `.gitignore` sesuai SETUP §1. `.env.example` sesuai SETUP §4.

- [ ] **Step 3: Tulis tes integritas level yang gagal**

```ts
// src/content/levels.test.ts
test("ada 20 level dengan id 1..20 berurutan", () => {
  expect(LEVELS.map((l) => l.id)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
});
test("hanya level 1–3 yang trial", () => {
  expect(LEVELS.filter((l) => l.trial).map((l) => l.id)).toEqual([1, 2, 3]);
});
test("bab sesuai file riset", () => {
  const ch = (id: number) => getLevel(id)!.chapter;
  expect([1, 7, 8, 12, 13, 17, 18, 20].map(ch)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
});
test("level target-game punya note", () => {
  for (const l of LEVELS.filter((l) => l.targetIsGameOnly)) expect(l.funfact.note).toBeTruthy();
  expect(LEVELS.filter((l) => l.targetIsGameOnly).map((l) => l.id)).toEqual([13, 14, 15, 16, 17]);
});
test("setiap step punya repeat ≥ 1 dan tepat satu dari phonemes/segments", () => {
  for (const s of LEVELS.flatMap((l) => l.steps)) {
    expect(s.repeat).toBeGreaterThanOrEqual(1);
    expect(Boolean(s.phonemes !== undefined) !== Boolean(s.segments)).toBe(true);
    if (s.segments) expect(s.repeat).toBe(1);
  }
});
test("total bacaan level", () => {
  expect(levelTotalReadings(getLevel(1)!)).toBe(33);
  expect(levelTotalReadings(getLevel(3)!)).toBe(34);   // 33 takbir + 1 tahlil
  expect(levelTotalReadings(getLevel(4)!)).toBe(4);    // 3 istighfar + 1 antas-salam
  expect(levelTotalReadings(getLevel(20)!)).toBe(100);
});
test("setiap funfact punya rujukan", () => {
  for (const l of LEVELS) expect(l.funfact.references.length).toBeGreaterThan(0);
});
```

- [ ] **Step 4: Jalankan tes, pastikan gagal**

Run: `npx vitest run src/content` → Expected: FAIL (modul belum ada).

- [ ] **Step 5: Tulis `types.ts` dan `levels.ts`**

Isi diambil dari tabel "Level yang lolos" dan "Teks lafal" di file riset:
- Target sesuai kolom Target. Lv 3 = 2 step (takbir 33, tahlil penyempurna 1). Lv 4 = 2 step (istighfar 3, antas-salam 1).
- Lv 5 (Ayat Kursi, 1 step, segmen per ayat-penggalan dari Qur'an Kemenag), Lv 7 (3 step: al-Ikhlas, al-Falaq, an-Nas,
  segmen per ayat, tanpa basmalah), Lv 6 dan Lv 12 (segmen per frasa), Lv 8–11 dan lainnya = `phonemes` + `repeat`.
- `phonemes: ""` dulu (diisi di Task 3).
- `minMsPerRep` awal: 1–2 kata 500, 3–5 kata 900, frasa panjang 1500, segmen ayat 1500.
- `funfact.body` disusun dari kolom "Faedah menurut naskah" dengan redaksi naskah (perhatikan "Catatan redaksi").
  `references` dari kolom Rujukan. `note` untuk Lv 13–17: "Hadits ini tidak menyebut jumlah tertentu. Angka {n} hanya target di game ini."
- `timeHint`: Lv 1–7 `after-salah`, Lv 8 dan 9 `after-subuh`, Lv 10 `after-maghrib`, Lv 11 dan 12 `morning-evening`, sisanya `daily`.

- [ ] **Step 6: Jalankan semua pemeriksaan**

Run: `npx vitest run src/content`, `npm run lint`, `npm run build` → Expected: semua PASS.

- [ ] **Step 7: Checkpoint** — laporkan file yang berubah ke pemilik.

---

### Task 2: Aset ORT + model

**Files:**
- Create: `scripts/copy-ort.mjs`, `scripts/download-model.mjs`
- Modify: `package.json` (scripts `postinstall`, `predev`, `prebuild`), `next.config.ts` (headers)
- Create: `docs/riset/evaluasi-pengenal-suara.md` (bagian "Penyajian model")

**Interfaces:**
- Produces: `/ort/ort-wasm*.{wasm,mjs}` dan `/models/zipformer_a0w_ep1_a05.int8.onnx` tersaji saat `npm run dev`.
- Produces: konstanta `MODEL_URL` di `src/lib/speech/config.ts` = `process.env.NEXT_PUBLIC_MODEL_URL || "/models/zipformer_a0w_ep1_a05.int8.onnx"`.

- [ ] **Step 1: `copy-ort.mjs`** menyalin file `^ort-wasm.*\.(wasm|mjs)$` dari `node_modules/onnxruntime-web/dist` ke `public/ort/`, lalu mencetak `copy-ort: N files -> public/ort`.
- [ ] **Step 2: `download-model.mjs`** mengunduh model ke `public/models/<nama>.part`, me-rename ke nama final hanya kalau unduhan lengkap, dan dilewati kalau file final sudah ada dengan ukuran > 60 MB.
- [ ] **Step 3: Header** di `next.config.ts`: `Cache-Control: public, max-age=31536000, immutable` untuk `/models/:path*` dan `/ort/:path*`.
- [ ] **Step 4: Verifikasi**

Run: `npm install && npm run dev`, lalu `curl -sI http://localhost:3000/models/zipformer_a0w_ep1_a05.int8.onnx`.
Expected: `200`, `content-length` ≈ 66 MB, dan header cache immutable.

- [ ] **Step 5: Cek CORS URL release GitHub (ARCHITECTURE §7.3 pilihan 1)**

Run: `curl -sIL -H "Origin: https://example.vercel.app" <URL model>` dan lihat respons terakhir.
Catat di `docs/riset/evaluasi-pengenal-suara.md` apakah ada `access-control-allow-origin`. Kalau tidak ada, tulis
"perlu salinan Hugging Face (tugas pemilik, SETUP §5)".

- [ ] **Step 6: Checkpoint.**

---

### Task 3: Scorer Tilawa + fonem

**Files:**
- Create: `src/lib/speech/scorer.ts`, `src/lib/speech/config.ts`
- Modify: `src/content/levels.ts` (isi `phonemes` dan `segments[].phonemes`)
- Test: `src/lib/speech/scorer.test.ts`, tambahan di `src/content/levels.test.ts`

**Interfaces:**
- Consumes: `LEVELS` (Task 1), file model (Task 2).
- Produces:
  ```ts
  export type Encoded = /* tipe log-prob per frame dari @tilawa/core */;
  export interface PhonemeScorer {
    encode(pcm16k: Float32Array): Promise<Encoded>;
    score(encoded: Encoded, phonemes: string): number;   // (forcedLogLik − freeLogLik) / jumlahToken
    isValidPhonemes(phonemes: string): boolean;           // semua token ada di kosakata model
  }
  export function createScorer(ort: unknown, model: Uint8Array): Promise<PhonemeScorer>;
  ```
- Produces: `RECOGNIZER_CONFIG` di `config.ts`:
  `{ sampleRate: 16000, frameMs: 20, energyThreshold, minSpeechMs: 300, minSilenceMs: 250, maxUtteranceMs: 8000, scoreThreshold, maxRepeatsPerUtterance: 3 }`.
  `energyThreshold` dan `scoreThreshold` awal ditentukan di Step 4, lalu disetel ulang di Task 5.

- [ ] **Step 1: Pelajari API** dari `node_modules/@tilawa/core/README.md` dan `dist/**/*.d.ts` (encoder Zipformer, `forcedLogLik`, `freeLogLik`, kosakata fonem, konversi teks → fonem kalau ada). Tulis ringkasan 10–20 baris di `docs/riset/evaluasi-pengenal-suara.md` bagian "API Tilawa".
- [ ] **Step 2: Tes yang gagal**

```ts
// src/lib/speech/scorer.test.ts — di-skip kalau public/models belum ada
const hasModel = existsSync(MODEL_PATH);
describe.skipIf(!hasModel)("scorer (model asli)", () => {
  test("hening 2 detik menghasilkan skor di bawah ambang untuk 'subhanallah'", async () => {
    const s = await createScorer(ortNode, readFileSync(MODEL_PATH));
    const enc = await s.encode(new Float32Array(32000));
    expect(s.score(enc, getLevel(1)!.steps[0].phonemes!)).toBeLessThan(RECOGNIZER_CONFIG.scoreThreshold);
  });
});
// src/content/levels.test.ts
test.skipIf(!hasModel)("semua fonem valid di kosakata model", async () => {
  const s = await createScorer(ortNode, readFileSync(MODEL_PATH));
  for (const st of LEVELS.flatMap((l) => l.steps))
    for (const p of st.segments ? st.segments.map((g) => g.phonemes) : [st.phonemes!])
      expect(s.isValidPhonemes(p) && p.length > 0).toBe(true);
});
```

- [ ] **Step 3: Implementasi `createScorer`**, dipakai bersama `onnxruntime-node` (tes/eval) dan `onnxruntime-web` (worker); `ort` disuntikkan. Isi semua `phonemes` di `levels.ts` dengan kosakata Tilawa, mengikuti lafal Arab.
- [ ] **Step 4: Ambang awal.** Kalau `eval-audio/` sudah berisi klip Lv 1 dari pemilik, bandingkan skor klip itu
  dengan skor hening, lalu set `scoreThreshold` di tengahnya. Kalau belum ada, pakai skor hening + 1.0 sebagai nilai
  sementara dan tandai `// TODO setel di Task 5`. `energyThreshold` = RMS hening × 3 (minimal 0.005). Catat angkanya di
  file evaluasi. `MODEL_PATH` untuk tes = `public/models/zipformer_a0w_ep1_a05.int8.onnx`.
- [ ] **Step 5: Run** `npx vitest run src/lib/speech src/content` → PASS. `npm run lint`, `npm run build` → PASS.
- [ ] **Step 6: Checkpoint.**

---

### Task 4: Segmenter + Counter (logika murni)

**Files:**
- Create: `src/lib/speech/segmenter.ts`, `src/lib/speech/counter.ts`
- Test: `src/lib/speech/segmenter.test.ts`, `src/lib/speech/counter.test.ts`

**Interfaces:**
- Consumes: `PhonemeScorer`, `RECOGNIZER_CONFIG` (Task 3), `LevelStep` (Task 1).
- Produces:
  ```ts
  export class Segmenter {
    constructor(cfg: typeof RECOGNIZER_CONFIG);
    push(pcm16k: Float32Array): Float32Array[];   // ucapan yang sudah selesai (diakhiri hening ≥ minSilenceMs)
    flush(): Float32Array | null;
    reset(): void;                                 // kosongkan buffer (privasi)
  }
  export type CounterEvent =
    | { type: "hit"; stepId: string; count: number }            // count = total bacaan step ini sejauh ini
    | { type: "segment"; stepId: string; segmentIndex: number }
    | { type: "step-done"; stepId: string };
  export class Counter {
    constructor(scorer: PhonemeScorer, cfg: typeof RECOGNIZER_CONFIG);
    setStep(step: LevelStep, alreadyDone?: number): void;
    onUtterance(pcm16k: Float32Array): Promise<CounterEvent[]>;
  }
  ```

Algoritma counter (step `repeat`): encode ucapan sekali, lalu untuk k = 1..min(maxRepeatsPerUtterance, sisa) hitung
`score(enc, (phonemes + " ").repeat(k).trim())`. Pilih k dengan skor tertinggi yang ≥ ambang. Kalau tidak ada yang lolos,
tidak ada hit. Untuk step bersegmen, hanya cocokkan `segments[nextIndex]`.

- [ ] **Step 1: Tes segmenter yang gagal** (sinyal sintetis: sinus 440 Hz amplitudo 0.3 = "bicara", nol = hening)

```ts
test("3 ledakan bicara 600 ms dipisah hening 400 ms → 3 ucapan", ...);
test("jeda 100 ms (< minSilenceMs) tidak memotong ucapan", ...);
test("bicara < minSpeechMs (100 ms, mis. ketukan) diabaikan", ...);
test("bicara terus-menerus 20 detik dipotong paksa setiap maxUtteranceMs", ...); // Review Focus 5
test("reset() membuang ucapan yang sedang terkumpul", ...);
```

- [ ] **Step 2: Tes counter yang gagal** (pakai `FakeScorer` yang skornya ditentukan per string fonem)

```ts
test("skor di bawah ambang → tidak ada hit", ...);                       // Review Focus 4
test("ucapan berisi 2 pengulangan (k=2 skor tertinggi) → count naik 2", ...);
test("hitungan tidak melebihi repeat; setelah penuh → step-done sekali, ucapan berikutnya diabaikan", ...); // Review Focus 5
test("step bersegmen: segmen keluar urut; segmen yang bukan nextIndex tidak dihitung", ...);
test("setStep(step, 10) melanjutkan dari 10", ...);
```

- [ ] **Step 3: Run** → FAIL. **Step 4: Implementasi.** **Step 5: Run** `npx vitest run src/lib/speech` → PASS. lint + build → PASS.
- [ ] **Step 6: Checkpoint.**

---

### Task 5: Evaluasi akurasi + penyetelan (gerbang Rencana 1)

**Prasyarat dari pemilik:** file rekaman di `eval-audio/` (WAV, 16 kHz, mono; konversi:
`ffmpeg -i in.ext -ac 1 -ar 16000 out.wav`) dan `eval-audio/labels.json`:
`[{ "file": "lv1-a.wav", "levelId": 1, "stepId": "lv1-tasbih", "count": 33 }, ...]`, termasuk beberapa klip
obrolan/bunyi latar dengan `"count": 0`. Kalau belum ada, berhenti dan minta ke pemilik.

**Files:**
- Create: `scripts/lib/read-wav.ts`, `scripts/eval-recognizer.ts`
- Modify: `src/lib/speech/config.ts` (nilai hasil setel), `docs/riset/evaluasi-pengenal-suara.md`
- Modify: `package.json` → `"eval:speech": "tsx scripts/eval-recognizer.ts"`

**Interfaces:**
- Consumes: `createScorer`, `Segmenter`, `Counter`, `getLevel`.
- Produces: laporan per level: `dikenali = min(hitung, label) / label`, `salah hitung = max(0, hitung − label) / max(label, 1)`,
  dan untuk klip `count: 0`: jumlah hit.

- [ ] **Step 1:** `read-wav.ts`: `readWav16kMono(path): Float32Array`. Tolak dengan pesan jelas kalau sample rate ≠ 16000 atau channel ≠ 1 (pakai `wavefile`).
- [ ] **Step 2:** `eval-recognizer.ts` mengalirkan tiap file ke `Segmenter` per potongan 100 ms → `Counter`, lalu mencetak tabel dan menulis tabel ke `docs/riset/evaluasi-pengenal-suara.md` bagian "Hasil".
- [ ] **Step 3:** Run `npm run eval:speech`. Setel `scoreThreshold`, `energyThreshold`, `minSilenceMs`, dan `minMsPerRep` per level. Ulangi sampai rata-rata **dikenali ≥ 90% dan salah hitung ≤ 5%**, atau sampai perbaikan berhenti.
- [ ] **Step 4: Gerbang.** Kalau hasil akhir di bawah target tapi **dikenali ≥ 75% dan salah hitung ≤ 10%** → lanjut, dan catat level yang lemah. Kalau di bawah batas itu → berhenti dan laporkan ke pemilik dengan angka per level.
- [ ] **Step 5:** `npm test`, lint, build → PASS. **Checkpoint** dengan ringkasan angka.

---

### Task 6: Pipeline browser + halaman debug

**Files:**
- Create: `src/lib/speech/protocol.ts`, `src/workers/recognizer.worker.ts`, `public/audio-worklet/capture.js`
- Create: `src/lib/speech/model-cache.ts`, `src/lib/speech/support.ts`, `src/lib/speech/recorder.ts`, `src/lib/speech/engine-client.ts`
- Create: `src/app/dev/recognizer/page.tsx`
- Test: `src/lib/speech/model-cache.test.ts`, `src/lib/speech/recorder.dom.test.ts`, `src/lib/speech/engine-client.test.ts`

**Interfaces:**
- Consumes: `Segmenter`, `Counter`, `createScorer`, `RECOGNIZER_CONFIG`, `MODEL_URL`, `getLevel`.
- Produces:
  ```ts
  // protocol.ts — sesuai ARCHITECTURE §7.1 (sudah diselaraskan)
  export type ToWorker =
    | { type: "init"; modelUrl: string; ortBase: "/ort/" }
    | { type: "start"; levelId: number; stepIndex: number; alreadyDone: number }
    | { type: "audio"; pcm: Float32Array; sampleRate: number }
    | { type: "pause" } | { type: "stop" };
  export type FromWorker =
    | { type: "progress"; loaded: number; total: number } | { type: "ready" }
    | { type: "hit"; stepId: string; count: number } | { type: "segment"; stepId: string; segmentIndex: number }
    | { type: "step-done"; stepId: string } | { type: "level"; rms: number }
    | { type: "error"; code: "model-download" | "model-load" | "internal" };

  // model-cache.ts
  export function getModel(opts: { url: string; cacheStorage: CacheStorage; fetchFn: typeof fetch;
    onProgress?: (loaded: number, total: number) => void }): Promise<Uint8Array>;

  // support.ts
  export function checkSupport(): Promise<{ ok: true } | { ok: false; reason: "no-simd" | "no-worklet" | "no-mic" }>;

  // recorder.ts
  export interface Recorder { start(onPcm: (pcm: Float32Array, sampleRate: number) => void): Promise<void>; stop(): void; }
  export function createRecorder(deps?: { mediaDevices?: MediaDevices; doc?: Document }): Recorder;

  // engine-client.ts
  export type MicState = "idle" | "downloading" | "loading-model" | "listening" | "paused" | "denied" | "unsupported" | "error";
  export function createRecognizerClient(deps: { workerFactory: () => Worker; recorder: Recorder;
    support: typeof checkSupport }): {
      state: MicState; subscribe(fn: (s: MicState, e?: FromWorker) => void): () => void;
      start(levelId: number, stepIndex?: number, alreadyDone?: number): Promise<void>;
      pause(): void; stop(): void;
    };
  ```
- Worker: resample ke 16 kHz kalau perlu → `Segmenter` → `Counter`. Hanya pesan `FromWorker` yang dikirim keluar.
  Saat menerima `stop`/`pause`, panggil `segmenter.reset()`.

- [ ] **Step 1: Tes yang gagal**

```ts
// model-cache.test.ts (fake CacheStorage + fake fetch dengan ReadableStream)
test("unduhan lengkap disimpan ke cache, panggilan kedua tidak fetch lagi", ...);
test("onProgress dipanggil naik sampai total", ...);
test("stream terputus sebelum content-length → reject dan TIDAK disimpan ke cache", ...); // Review Focus 3
// recorder.dom.test.ts (fake mediaDevices + document)
test("visibilitychange ke hidden → semua track dihentikan", ...);                      // Review Focus 2
test("stop() menghentikan track dan menutup AudioContext", ...);
// engine-client.test.ts (fake worker/recorder/support)
test("getUserMedia NotAllowedError → state 'denied'", ...);                              // Review Focus 1
test("track berakhir di tengah level (izin dicabut) → state 'denied'", ...);             // Review Focus 1
test("support no-simd → state 'unsupported', worker tidak dibuat", ...);
test("progress → 'downloading', ready → 'listening'", ...);
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implementasi.** Worker dibuat dengan
  `new Worker(new URL("../../workers/recognizer.worker.ts", import.meta.url), { type: "module" })`. ORT di worker:
  `import * as ort from "onnxruntime-web/wasm"`, `ort.env.wasm.wasmPaths = "/ort/"`, `ort.env.wasm.numThreads = 1`.
  `capture.js` mengirim frame Float32 ke main thread setiap ~100 ms.
- [ ] **Step 4: Halaman debug** `/dev/recognizer` (`notFound()` kalau `NODE_ENV === "production"`): pilih level dan step,
  tombol Mulai/Jeda/Stop, tampilkan `MicState`, hitungan, segmen, dan bar RMS. Belum pakai tema (Rencana 2).
- [ ] **Step 5: Run** `npm test`, lint, build → PASS.
- [ ] **Step 6: Uji manual**
  - Desktop Chrome: `npm run dev` → `/dev/recognizer` → Lv 1, baca 5x → hitungan 5.
  - Lv 5 (Ayat Kursi) → penggalan maju berurutan.
  - DevTools → Network: tidak ada request selama mendengarkan, selain unduhan model pertama.
  - HP Android lewat `npm run dev -- --experimental-https` di jaringan yang sama → hitungan berjalan.
  - Catat hasilnya di file evaluasi.
- [ ] **Step 7: Checkpoint.**

---

## Rencana lanjutan (ditulis setelah Rencana 1 selesai)

**Rencana 2: Game inti.** Firebase (klien + admin + emulator + rules + tes rules), `toWibDate`, `nextStreak`,
`isUnlocked`, `validateRunDuration`, API `runs` dan `complete` (trial limit, level terkunci, TOO_FAST), token tema +
`resolveTheme` + script anti-kedip, peta level, layar main memakai `engine-client`, kartu funfact, TrialGate, beranda.
Hasilnya: tamu bisa main Lv 1–3 dari awal sampai funfact dengan streak, di keempat tema.

**Rencana 3: Akun & sosial.** Daftar/masuk (link anonim), `register`, `merge-ticket` + `merge` + `mergeStreak`,
profil (nickname/foto dengan cooldown, password, sembunyi, hapus akun), leaderboard + `leaderboard/me`, cron reset
streak, halaman Tentang dan Privasi, deploy Vercel + penyajian model produksi, dan daftar cek PRD §7 di HP asli.
