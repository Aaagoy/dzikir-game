// Offline accuracy check of the recognizer against the owner's recordings in eval-audio/.
// Reads local files and writes the results table to docs/riset/evaluasi-pengenal-suara.md. No network.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import * as ort from "onnxruntime-node";
import { getLevel } from "../src/content/levels";
import { RECOGNIZER_CONFIG } from "../src/lib/speech/config";
import { createScorer } from "../src/lib/speech/scorer";
import { evaluateClip, summarizeLevel, scoreClip } from "./lib/evaluate";
import { readWav16kMono } from "./lib/read-wav";

const DIR = "eval-audio";
const LABELS = `${DIR}/labels.json`;
const MODEL = "public/models/zipformer_a0w_ep1_a05.int8.onnx";
const DOC = "docs/riset/evaluasi-pengenal-suara.md";
const BEGIN = "<!-- eval:begin -->";
const END = "<!-- eval:end -->";

type Label = { file: string; levelId: number; stepId: string; count: number };

function parseLabels(raw: unknown): Label[] {
  if (!Array.isArray(raw)) throw new Error(`${LABELS} harus berupa array`);
  return raw.map((e, i) => {
    const ok =
      e && typeof e.file === "string" && Number.isInteger(e.levelId) && typeof e.stepId === "string" &&
      Number.isInteger(e.count) && e.count >= 0;
    if (!ok) throw new Error(`${LABELS} entri #${i} tidak valid: perlu file, levelId, stepId, count (bilangan bulat >= 0)`);
    return e as Label;
  });
}

function help(): void {
  console.log(`Belum ada ${LABELS}, jadi evaluasi dilewati (tidak ada hasil yang ditulis).

Siapkan folder ${DIR}/ (tidak ikut git) berisi:
  1. Rekaman WAV mono, 16 kHz, 44,1 kHz, atau 48 kHz (44,1/48 kHz di-resample dengan Resampler yang sama
     seperti di browser). Konversi dari format lain:
       ffmpeg -i in.ext -ac 1 -ar 16000 out.wav
  2. ${LABELS}, daftar satu entri per file:
       [
         { "file": "lv1-a.wav", "levelId": 1, "stepId": "lv1-tasbih", "count": 33 },
         { "file": "obrolan.wav", "levelId": 1, "stepId": "lv1-tasbih", "count": 0 }
       ]
     "count" = jumlah bacaan sebenarnya di rekaman. Sertakan beberapa klip obrolan atau bunyi latar
     dengan "count": 0 untuk mengukur salah hitung.

Lalu jalankan lagi: npm run eval:speech`);
}

async function main(): Promise<void> {
  if (!existsSync(LABELS)) {
    help();
    return;
  }
  if (!existsSync(MODEL)) throw new Error(`Model tidak ada di ${MODEL}. Jalankan: node scripts/download-model.mjs`);
  const labels = parseLabels(JSON.parse(readFileSync(LABELS, "utf8")));
  const scorer = await createScorer(ort, new Uint8Array(readFileSync(MODEL)));
  const cfg = { ...RECOGNIZER_CONFIG };

  const byLevel = new Map<number, { label: number; hits: number }[]>();
  for (const l of labels) {
    const step = getLevel(l.levelId)?.steps.find((s) => s.id === l.stepId);
    if (!step) throw new Error(`Level/step tidak dikenal: ${l.levelId} ${l.stepId} (${l.file})`);
    const hits = await evaluateClip(readWav16kMono(`${DIR}/${l.file}`), step, scorer, cfg);
    const s = scoreClip(hits, l.count);
    console.log(`${l.file}: label ${l.count}, hit ${hits}, dikenali ${(s.recognized * 100).toFixed(0)}%, salah hitung ${(s.overcount * 100).toFixed(0)}%`);
    byLevel.set(l.levelId, [...(byLevel.get(l.levelId) ?? []), { label: l.count, hits }]);
  }

  const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
  const rows = [...byLevel.entries()]
    .sort(([a], [b]) => a - b)
    .map(([id, clips]) => ({ id, s: summarizeLevel(clips) }));
  const lines = [
    "| Level | Klip berlabel | Dikenali | Salah hitung | Klip count 0 | Hit di klip count 0 |",
    "|---|---|---|---|---|---|",
    ...rows.map(({ id, s }) => `| ${id} | ${s.clips} | ${pct(s.recognized)} | ${pct(s.overcount)} | ${s.negativeClips} | ${s.negativeHits} |`),
  ];
  const withClips = rows.filter((r) => r.s.clips > 0);
  if (withClips.length) {
    const m = (f: (s: ReturnType<typeof summarizeLevel>) => number) => withClips.reduce((a, r) => a + f(r.s), 0) / withClips.length;
    lines.push(`| **Rata-rata** | | **${pct(m((s) => s.recognized))}** | **${pct(m((s) => s.overcount))}** | | |`);
  }
  const table = lines.join("\n");
  console.log(`\n${table}`);

  const cfgLine =
    `Konfigurasi: scoreThreshold ${cfg.scoreThreshold}, energyThreshold ${cfg.energyThreshold}, ` +
    `minSilenceMs ${cfg.minSilenceMs}, maxJoinGapMs ${cfg.maxJoinGapMs}, msPerPhoneme ${cfg.msPerPhoneme}.`;
  const block = `${BEGIN}\n${cfgLine}\n\n${table}\n${END}`;
  const doc = readFileSync(DOC, "utf8");
  const start = doc.indexOf(BEGIN);
  const end = doc.indexOf(END);
  if (start < 0 || end < start) throw new Error(`Penanda ${BEGIN} ... ${END} tidak ditemukan di ${DOC}`);
  writeFileSync(DOC, doc.slice(0, start) + block + doc.slice(end + END.length));
  console.log(`\nTabel ditulis ke ${DOC}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
