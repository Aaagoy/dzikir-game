import { describe, expect, test } from "vitest";
import { Resampler } from "./resample";

function chunks(total: number, size: number, fill: (i: number) => number): Float32Array[] {
  const out: Float32Array[] = [];
  for (let start = 0; start < total; start += size) {
    const n = Math.min(size, total - start);
    out.push(Float32Array.from({ length: n }, (_, i) => fill(start + i)));
  }
  return out;
}

function run(r: Resampler, parts: Float32Array[]): Float32Array {
  const outs = parts.map((p) => r.process(p));
  const total = outs.reduce((s, o) => s + o.length, 0);
  const all = new Float32Array(total);
  let pos = 0;
  for (const o of outs) {
    all.set(o, pos);
    pos += o.length;
  }
  return all;
}

function rmsOf(x: Float32Array): number {
  let s = 0;
  for (const v of x) s += v * v;
  return Math.sqrt(s / x.length);
}

/** Output RMS of a 1 s full-scale tone relative to the input RMS, in dB (edges skipped). */
function attenuationDb(rate: number, freq: number): number {
  const out = run(new Resampler(rate, 16000), chunks(rate, 4800, (i) => Math.sin((2 * Math.PI * freq * i) / rate)));
  return 20 * Math.log10(rmsOf(out.subarray(400, out.length - 400)) / Math.SQRT1_2);
}

describe("Resampler", () => {
  test.each([48000, 44100, 22050])("1 detik %i Hz → ±16000 sampel (rasio panjang)", (rate) => {
    const out = run(new Resampler(rate, 16000), chunks(rate, Math.round(rate / 10), () => 0.1));
    expect(Math.abs(out.length - 16000)).toBeLessThanOrEqual(1);
  });

  test("sinyal DC tetap DC", () => {
    const out = run(new Resampler(44100, 16000), chunks(44100, 4410, () => 0.25));
    expect(out.length).toBeGreaterThan(0);
    for (const v of out) expect(v).toBeCloseTo(0.25, 6);
  });

  test("16 kHz → 16 kHz tidak diubah", () => {
    const input = Float32Array.from({ length: 1600 }, (_, i) => Math.sin(i / 10));
    const out = new Resampler(16000, 16000).process(input);
    expect(Array.from(out)).toEqual(Array.from(input));
  });

  test("hasil per potongan sama dengan sekali proses", () => {
    const fill = (i: number) => Math.sin(i / 7);
    const whole = run(new Resampler(48000, 16000), chunks(48000, 48000, fill));
    const parts = run(new Resampler(48000, 16000), chunks(48000, 1234, fill));
    expect(parts.length).toBe(whole.length);
    for (let i = 0; i < whole.length; i++) expect(parts[i]).toBeCloseTo(whole[i], 6);
  });

  test.each([48000, 44100])("nada 10 kHz pada %i Hz diredam ≥ 30 dB (tidak terlipat ke 6 kHz)", (rate) => {
    const att = attenuationDb(rate, 10000);
    console.info(`atenuasi 10 kHz @ ${rate} Hz: ${att.toFixed(1)} dB`);
    expect(att).toBeLessThanOrEqual(-30);
  });

  test.each([9000, 12000])("nada %i Hz pada 48 kHz diredam ≥ 30 dB", (freq) => {
    expect(attenuationDb(48000, freq)).toBeLessThanOrEqual(-30);
  });

  test.each([48000, 44100])("nada 1 kHz pada %i Hz lolos (redaman < 1 dB)", (rate) => {
    expect(attenuationDb(rate, 1000)).toBeGreaterThan(-1);
  });

  test("reset() membuang sisa sampel", () => {
    const r = new Resampler(48000, 16000);
    r.process(new Float32Array(2).fill(1)); // not enough for one output sample
    r.reset();
    const out = r.process(new Float32Array(3).fill(0));
    expect(Array.from(out)).toEqual([0]);
  });
});
