import { describe, expect, test } from "vitest";
import { Segmenter, type Utterance } from "./segmenter";
import { RECOGNIZER_CONFIG } from "./config";

const SR = RECOGNIZER_CONFIG.sampleRate;
const cfg = { ...RECOGNIZER_CONFIG, energyThreshold: 0.02, minSpeechMs: 300, minSilenceMs: 250, maxUtteranceMs: 8000 };

const n = (ms: number) => Math.round((ms * SR) / 1000);
const speech = (ms: number) => Float32Array.from({ length: n(ms) }, (_, i) => 0.3 * Math.sin((2 * Math.PI * 440 * i) / SR));
const silence = (ms: number) => new Float32Array(n(ms));
const cat = (...parts: Float32Array[]) => {
  const out = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};

describe("Segmenter", () => {
  test("3 ledakan bicara 600 ms dipisah hening 400 ms → 3 ucapan", () => {
    const s = new Segmenter(cfg);
    const out = s.push(cat(speech(600), silence(400), speech(600), silence(400), speech(600), silence(400)));
    expect(out).toHaveLength(3);
    expect(s.flush()).toBeNull();
  });

  test("ucapan dipangkas: tidak memuat seluruh hening, hanya pad ≤ 150 ms", () => {
    const s = new Segmenter(cfg);
    const out = s.push(cat(silence(1000), speech(600), silence(2000)));
    expect(out).toHaveLength(1);
    expect(out[0].pcm.length).toBeGreaterThanOrEqual(n(600));
    expect(out[0].pcm.length).toBeLessThanOrEqual(n(600 + 300));
  });

  test("jeda 100 ms (< minSilenceMs) tidak memotong ucapan", () => {
    const s = new Segmenter(cfg);
    const out = s.push(cat(speech(500), silence(100), speech(500), silence(400)));
    expect(out).toHaveLength(1);
    expect(out[0].pcm.length).toBeGreaterThanOrEqual(n(1100));
  });

  test("bicara < minSpeechMs (100 ms, mis. ketukan) diabaikan", () => {
    const s = new Segmenter(cfg);
    const out = s.push(cat(speech(100), silence(500)));
    expect(out).toHaveLength(0);
    expect(s.flush()).toBeNull();
  });

  test("bicara terus-menerus 20 detik dipotong paksa setiap maxUtteranceMs", () => {
    const s = new Segmenter(cfg);
    const out = s.push(speech(20000));
    expect(out).toHaveLength(2);
    for (const u of out) expect(u.pcm.length).toBeLessThanOrEqual(n(8000));
    const rest = s.flush();
    expect(rest).not.toBeNull();
    expect(rest!.pcm.length).toBeGreaterThan(n(3000));
  });

  test("reset() membuang ucapan yang sedang terkumpul", () => {
    const s = new Segmenter(cfg);
    expect(s.push(speech(600))).toHaveLength(0);
    s.reset();
    expect(s.flush()).toBeNull();
    expect(s.push(silence(500))).toHaveLength(0);
  });

  test("chunk tidak sejajar frame (137 sampel) memberi hasil sama", () => {
    const sig = cat(speech(600), silence(400), speech(600), silence(400));
    const a = new Segmenter(cfg).push(sig);
    const s = new Segmenter(cfg);
    const b: Utterance[] = [];
    for (let i = 0; i < sig.length; i += 137) b.push(...s.push(sig.subarray(i, i + 137)));
    expect(b).toEqual(a);
  });

  test("flush() mengeluarkan ucapan yang belum diakhiri hening", () => {
    const s = new Segmenter(cfg);
    s.push(speech(600));
    expect(s.flush()).not.toBeNull();
  });

  test("ucapan membawa startMs/endMs relatif awal aliran; panjang pcm = endMs - startMs", () => {
    const s = new Segmenter(cfg);
    const out = s.push(cat(silence(1000), speech(600), silence(1000), speech(600), silence(1000)));
    expect(out).toHaveLength(2);
    // speech at 1000-1600 and 2600-3200 ms, with up to 150 ms pad on each side
    expect(out[0].startMs).toBeGreaterThanOrEqual(850);
    expect(out[0].startMs).toBeLessThanOrEqual(1000);
    expect(out[0].endMs).toBeGreaterThanOrEqual(1600);
    expect(out[0].endMs).toBeLessThanOrEqual(1750);
    expect(out[1].startMs).toBeGreaterThanOrEqual(2450);
    expect(out[1].startMs).toBeLessThanOrEqual(2600);
    for (const u of out) expect(u.pcm.length).toBe(n(u.endMs - u.startMs));
  });

  test("potongan paksa bersambung: endMs potongan pertama = startMs potongan berikutnya", () => {
    const s = new Segmenter(cfg);
    const out = s.push(speech(20000));
    expect(out[0].startMs).toBe(0);
    expect(out[0].endMs).toBe(8000);
    expect(out[1].startMs).toBe(8000);
  });

  test("reset() memulai jam dari 0 lagi", () => {
    const s = new Segmenter(cfg);
    s.push(cat(silence(3000), speech(600)));
    s.reset();
    const out = s.push(cat(speech(600), silence(500)));
    expect(out[0].startMs).toBe(0);
  });

  test("setMaxUtteranceMs(16000): bacaan 12 detik tanpa jeda tidak dipotong", () => {
    const s = new Segmenter(cfg);
    s.setMaxUtteranceMs(16000);
    const out = s.push(cat(speech(12000), silence(500)));
    expect(out).toHaveLength(1);
    expect(out[0].pcm.length).toBeGreaterThanOrEqual(n(12000));
  });
});
