import { existsSync, readFileSync } from "node:fs";
import * as ortNode from "onnxruntime-node";
import { getLevel, LEVELS } from "@/content/levels";
import { RECOGNIZER_CONFIG } from "./config";
import {
  createScorer,
  encodedFromLogProbs,
  isValidPhonemes,
  PHONEME_BLANK_ID,
  PHONEME_VOCAB_SIZE,
  phonemeIds,
  scoreEncoded,
  type PhonemeScorer,
} from "./scorer";

const MODEL_PATH = "public/models/zipformer_a0w_ep1_a05.int8.onnx";
const hasModel = existsSync(MODEL_PATH);
const MODEL_TIMEOUT = 60_000;

/** Synthetic log-probs where frame t puts almost all mass on `path[t]` (a token id or the blank). */
function peaked(path: number[]): Float32Array {
  const V = PHONEME_VOCAB_SIZE;
  const rest = Math.log(0.01 / (V - 1));
  const lp = new Float32Array(path.length * V).fill(rest);
  path.forEach((id, t) => (lp[t * V + id] = Math.log(0.99)));
  return lp;
}

/** Deterministic white noise in [-amp, amp]. */
function whiteNoise(samples: number, amp: number, seed = 1): Float32Array {
  let s = seed >>> 0;
  const out = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    out[i] = (s / 0xffffffff - 0.5) * 2 * amp;
  }
  return out;
}

describe("fonem dan skor (tanpa model)", () => {
  test("isValidPhonemes menerima aksara fonem Tilawa dan menolak yang lain", () => {
    expect(isValidPhonemes("سُبحَاانَللَااه")).toBe(true);
    expect(isValidPhonemes("")).toBe(false);
    expect(isValidPhonemes("subhanallah")).toBe(false);
    expect(isValidPhonemes("سُبْحَانَ")).toBe(false); // sukun is not a phoneme token
    expect(isValidPhonemes("سُبحَاانَ للَااه")).toBe(false); // no spaces in the phoneme script
  });

  test("phonemeIds memakai token terpanjang (konsonan + harakat jadi satu token)", () => {
    const ids = phonemeIds("بِسم")!;
    expect(ids).toHaveLength(3); // "بِ", "س", "م"
    expect(phonemeIds("x")).toBeNull();
  });

  test("skor ≈ 0 kalau jalur terbaik sama dengan fonem target, dan jauh negatif kalau beda", () => {
    const target = phonemeIds("بِسم")!;
    const other = phonemeIds("قُل")!;
    const B = PHONEME_BLANK_ID;
    const enc = encodedFromLogProbs(peaked([B, target[0], target[0], B, target[1], B, target[2], B]), 8);
    expect(enc.frames).toBe(8);
    expect(scoreEncoded(enc, "بِسم")).toBeGreaterThan(-0.1);
    expect(scoreEncoded(enc, "قُل")).toBeLessThan(-5);
    expect(other.length).toBeGreaterThan(0);
  });

  test("skor -Infinity kalau frame terlalu sedikit untuk semua token", () => {
    const enc = encodedFromLogProbs(peaked([PHONEME_BLANK_ID, PHONEME_BLANK_ID]), 2);
    expect(scoreEncoded(enc, "سُبحَاانَللَااه")).toBe(-Infinity);
  });

  test("fonem tidak valid ditolak dengan error", () => {
    const enc = encodedFromLogProbs(peaked([PHONEME_BLANK_ID]), 1);
    expect(() => scoreEncoded(enc, "abc")).toThrow();
  });
});

describe("RECOGNIZER_CONFIG", () => {
  test("berisi nilai dari rencana", () => {
    expect(RECOGNIZER_CONFIG).toMatchObject({
      sampleRate: 16000,
      frameMs: 20,
      minSpeechMs: 300,
      minSilenceMs: 250,
      maxUtteranceMs: 8000,
      maxRepeatsPerUtterance: 3,
    });
    expect(RECOGNIZER_CONFIG.energyThreshold).toBeGreaterThanOrEqual(0.005);
    expect(Number.isFinite(RECOGNIZER_CONFIG.scoreThreshold)).toBe(true);
  });
});

describe.skipIf(!hasModel)("scorer (model asli)", () => {
  let s: PhonemeScorer;
  beforeAll(async () => {
    s = await createScorer(ortNode, readFileSync(MODEL_PATH));
  }, MODEL_TIMEOUT);

  test("hening 2 detik menghasilkan skor di bawah ambang untuk 'subhanallah'", async () => {
    const enc = await s.encode(new Float32Array(32000));
    expect(s.score(enc, getLevel(1)!.steps[0].phonemes!)).toBeLessThan(RECOGNIZER_CONFIG.scoreThreshold);
  });

  test("encode menghasilkan frame 40 ms (plus ekor hening)", async () => {
    const enc = await s.encode(new Float32Array(16000));
    expect(enc.frames).toBeGreaterThanOrEqual(25);
    expect(enc.frames).toBeLessThan(25 + 40);
  });

  test("encode berulang memberi hasil sama (state model di-reset)", async () => {
    const noise = whiteNoise(16000, 0.05);
    const p = getLevel(1)!.steps[0].phonemes!;
    const a = s.score(await s.encode(noise), p);
    const b = s.score(await s.encode(noise), p);
    expect(a).toBeCloseTo(b, 6);
  });

  test("encode paralel tidak saling mengganggu", async () => {
    const noise = whiteNoise(16000, 0.05, 7);
    const p = getLevel(2)!.steps[0].phonemes!;
    const solo = s.score(await s.encode(noise), p);
    const [x] = await Promise.all([s.encode(noise), s.encode(new Float32Array(8000))]);
    expect(s.score(x, p)).toBeCloseTo(solo, 6);
  });

  test(
    "derau putih di bawah ambang untuk semua dzikir",
    async () => {
      const phrases = LEVELS.flatMap((l) => l.steps).flatMap((st) =>
        st.segments ? st.segments.map((g) => g.phonemes) : [st.phonemes!],
      );
      // [seconds, amplitude]: includes the worst case measured for the threshold (4 s at 0.5).
      for (const [sec, amp] of [[2, 0.1], [4, 0.5], [8, 0.3]]) {
        const enc = await s.encode(whiteNoise(sec * 16000, amp, 1));
        for (const p of phrases) expect(s.score(enc, p)).toBeLessThan(RECOGNIZER_CONFIG.scoreThreshold);
      }
    },
    MODEL_TIMEOUT,
  );

  test("isValidPhonemes pada scorer sama dengan fungsi murninya", () => {
    expect(s.isValidPhonemes("سُبحَاانَللَااه")).toBe(true);
    expect(s.isValidPhonemes("abc")).toBe(false);
  });
});
