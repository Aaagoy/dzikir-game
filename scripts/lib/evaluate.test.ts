import { describe, expect, test } from "vitest";
import type { LevelStep } from "../../src/content/types";
import { RECOGNIZER_CONFIG } from "../../src/lib/speech/config";
import type { Encoded, PhonemeScorer } from "../../src/lib/speech/scorer";
import { evaluateClip, scoreClip, summarizeLevel } from "./evaluate";

const cfg = { ...RECOGNIZER_CONFIG, scoreThreshold: -2, maxRepeatsPerUtterance: 1, minSpeechMs: 100 };

/** Every utterance scores GOOD for the step phonemes. */
class FakeScorer implements PhonemeScorer {
  encodes = 0;
  async encode(): Promise<Encoded> {
    this.encodes++;
    return { frames: 1 } as unknown as Encoded;
  }
  score(): number {
    return -0.5;
  }
  isValidPhonemes(): boolean {
    return true;
  }
}

const step: LevelStep = { id: "s1", arabic: "", latin: "", meaning: "", repeat: 33, phonemes: "ab", minMsPerRep: 500 };

/** `bursts` loud bursts (0.4 s, amplitude 0.3) each followed by 0.6 s of silence. */
function signal(bursts: number): Float32Array {
  const out = new Float32Array(bursts * 16000);
  for (let b = 0; b < bursts; b++) for (let i = 0; i < 6400; i++) out[b * 16000 + i] = 0.3 * Math.sin(i / 5);
  return out;
}

describe("evaluateClip", () => {
  test("menghitung satu hit per ucapan terpisah", async () => {
    expect(await evaluateClip(signal(4), step, new FakeScorer(), cfg)).toBe(4);
  });

  test("hening → 0 hit", async () => {
    expect(await evaluateClip(new Float32Array(32000), step, new FakeScorer(), cfg)).toBe(0);
  });

  test("ucapan terakhir tanpa hening di belakang tetap dihitung (flush)", async () => {
    expect(await evaluateClip(signal(1).slice(0, 6400), step, new FakeScorer(), cfg)).toBe(1);
  });
});

describe("evaluateClip: step panjang", () => {
  test("bacaan 10 detik tanpa jeda pada step 102 fonem diencode utuh (batas per step, bukan 8 detik)", async () => {
    const lengths: number[] = [];
    const sc: PhonemeScorer = new FakeScorer();
    sc.encode = async (pcm) => (lengths.push(pcm.length), { frames: 1 } as unknown as Encoded);
    const long: LevelStep = { ...step, repeat: 1, phonemes: "a".repeat(102) };
    const pcm = new Float32Array(11 * 16000);
    for (let i = 0; i < 10 * 16000; i++) pcm[i] = 0.3 * Math.sin(i / 5);
    expect(await evaluateClip(pcm, long, sc, cfg)).toBe(1);
    expect(lengths).toHaveLength(1);
    expect(lengths[0]).toBeGreaterThanOrEqual(10 * 16000);
  });
});

describe("scoreClip", () => {
  test("dikenali = min(hit,label)/label, salah hitung = max(0,hit-label)/max(label,1)", () => {
    expect(scoreClip(30, 33)).toEqual({ recognized: 30 / 33, overcount: 0, hits: 30 });
    expect(scoreClip(36, 33)).toEqual({ recognized: 1, overcount: 3 / 33, hits: 36 });
  });

  test("klip count 0 melaporkan jumlah hit, dikenali 0 dan salah hitung = hit", () => {
    const r = scoreClip(2, 0);
    expect(r.hits).toBe(2);
    expect(r.recognized).toBe(0);
    expect(r.overcount).toBe(2);
    expect(scoreClip(0, 0)).toEqual({ recognized: 0, overcount: 0, hits: 0 });
  });
});

describe("summarizeLevel", () => {
  test("merata-ratakan dikenali/salah hitung klip berlabel dan menjumlah hit klip kosong", () => {
    const s = summarizeLevel([
      { label: 10, hits: 10 },
      { label: 10, hits: 5 },
      { label: 0, hits: 2 },
    ]);
    expect(s.clips).toBe(2);
    expect(s.recognized).toBeCloseTo(0.75);
    expect(s.overcount).toBe(0);
    expect(s.negativeClips).toBe(1);
    expect(s.negativeHits).toBe(2);
  });
});
