import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import wavefile from "wavefile";
import { Resampler } from "../../src/lib/speech/resample";
import { readWav16kMono } from "./read-wav";

const { WaveFile } = wavefile;
const dir = mkdtempSync(join(tmpdir(), "read-wav-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function write(name: string, channels: number, rate: number, samples: number[] | number[][]): string {
  const wav = new WaveFile();
  wav.fromScratch(channels, rate, "16", samples);
  const path = join(dir, name);
  writeFileSync(path, wav.toBuffer());
  return path;
}

describe("readWav16kMono", () => {
  test("16 kHz mono → Float32 -1..1 dengan panjang yang benar", () => {
    const path = write("ok.wav", 1, 16000, [0, 16384, -16384, 32767, -32768]);
    const pcm = readWav16kMono(path);
    expect(pcm).toBeInstanceOf(Float32Array);
    expect(pcm.length).toBe(5);
    expect(pcm[0]).toBeCloseTo(0, 5);
    expect(pcm[1]).toBeCloseTo(0.5, 3);
    expect(pcm[2]).toBeCloseTo(-0.5, 3);
    for (const v of pcm) {
      expect(v).toBeGreaterThanOrEqual(-1);
      expect(v).toBeLessThanOrEqual(1);
    }
  });

  test.each([44100, 48000])("%i Hz mono diterima dan di-resample ke 16 kHz lewat Resampler yang sama", (rate) => {
    const n = rate; // 1 s, 1 kHz tone at half scale
    const samples = Array.from({ length: n }, (_, i) => Math.round(16384 * Math.sin((2 * Math.PI * 1000 * i) / rate)));
    const path = write(`r${rate}.wav`, 1, rate, samples);
    const pcm = readWav16kMono(path);
    expect(Math.abs(pcm.length - 16000)).toBeLessThanOrEqual(1);
    const expected = new Resampler(rate, 16000).process(Float32Array.from(samples, (v) => v / 32768));
    expect(pcm.length).toBe(expected.length);
    let maxDiff = 0;
    for (let i = 0; i < pcm.length; i++) maxDiff = Math.max(maxDiff, Math.abs(pcm[i] - expected[i]));
    expect(maxDiff).toBeLessThan(1e-4); // only the int16 -> float scaling may differ
  });

  test("sample rate lain (8 kHz) ditolak dengan pesan jelas", () => {
    const path = write("rate8k.wav", 1, 8000, [0, 1, 2, 3]);
    expect(() => readWav16kMono(path)).toThrow(/8000/);
  });

  test("stereo ditolak dengan pesan jelas", () => {
    const path = write("stereo.wav", 2, 16000, [[0, 1, 2, 3], [3, 2, 1, 0]]);
    expect(() => readWav16kMono(path)).toThrow(/mono.*2|2.*channel/i);
  });
});
