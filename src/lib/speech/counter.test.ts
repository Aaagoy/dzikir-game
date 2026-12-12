import { describe, expect, test } from "vitest";
import { Counter } from "./counter";
import { RECOGNIZER_CONFIG } from "./config";
import type { Encoded, PhonemeScorer } from "./scorer";
import type { LevelStep } from "../../content/types";

const cfg = { ...RECOGNIZER_CONFIG, scoreThreshold: -2, maxRepeatsPerUtterance: 3 };
const GOOD = -0.5;
const BAD = -9;

class FakeScorer implements PhonemeScorer {
  encodes = 0;
  constructor(public scores: Record<string, number> = {}) {}
  async encode(): Promise<Encoded> {
    this.encodes++;
    return { frames: 1 } as unknown as Encoded;
  }
  score(_e: Encoded, phonemes: string): number {
    return this.scores[phonemes] ?? BAD;
  }
  isValidPhonemes(): boolean {
    return true;
  }
}

const pcm = new Float32Array(16000);
const step = (over: Partial<LevelStep> = {}): LevelStep => ({
  id: "s1", arabic: "", latin: "", meaning: "", repeat: 33, phonemes: "ab", minMsPerRep: 500, ...over,
});

describe("Counter", () => {
  test("skor di bawah ambang → tidak ada hit", async () => {
    const c = new Counter(new FakeScorer({ ab: -3 }), cfg);
    c.setStep(step());
    expect(await c.onUtterance(pcm)).toEqual([]);
  });

  test("1 pengulangan lolos → hit count 1; encode sekali per ucapan", async () => {
    const sc = new FakeScorer({ ab: GOOD });
    const c = new Counter(sc, cfg);
    c.setStep(step());
    expect(await c.onUtterance(pcm)).toEqual([{ type: "hit", stepId: "s1", count: 1 }]);
    expect(sc.encodes).toBe(1);
  });

  test("ucapan berisi 2 pengulangan (k=2 skor tertinggi) → count naik 2, satu event", async () => {
    const c = new Counter(new FakeScorer({ ab: -1.5, "abab": -0.2, "ababab": -1.0 }), cfg);
    c.setStep(step());
    expect(await c.onUtterance(pcm)).toEqual([{ type: "hit", stepId: "s1", count: 2 }]);
  });

  test("hitungan tidak melebihi repeat; setelah penuh → step-done sekali, ucapan berikutnya diabaikan", async () => {
    const sc = new FakeScorer({ ab: -1, "abab": -0.3, "ababab": -0.1 });
    const c = new Counter(sc, cfg);
    c.setStep(step({ repeat: 4 }), 2);
    const ev = await c.onUtterance(pcm); // remaining 2 → k max 2
    expect(ev).toEqual([
      { type: "hit", stepId: "s1", count: 4 },
      { type: "step-done", stepId: "s1" },
    ]);
    const before = sc.encodes;
    expect(await c.onUtterance(pcm)).toEqual([]);
    expect(sc.encodes).toBe(before);
  });

  test("step bersegmen: segmen keluar urut; segmen yang bukan nextIndex tidak dihitung", async () => {
    const sc = new FakeScorer({ p0: GOOD, p1: GOOD, p2: GOOD });
    const c = new Counter(sc, cfg);
    c.setStep(step({
      repeat: 1, phonemes: undefined,
      segments: [0, 1, 2].map((i) => ({ arabic: "", latin: "", phonemes: `p${i}` })),
    }));
    sc.scores = { p1: GOOD }; // only segment 1 matches, but index 0 is next
    expect(await c.onUtterance(pcm)).toEqual([]);
    sc.scores = { p0: GOOD };
    expect(await c.onUtterance(pcm)).toEqual([{ type: "segment", stepId: "s1", segmentIndex: 0 }]);
    sc.scores = { p1: GOOD };
    expect(await c.onUtterance(pcm)).toEqual([{ type: "segment", stepId: "s1", segmentIndex: 1 }]);
    sc.scores = { p2: GOOD };
    expect(await c.onUtterance(pcm)).toEqual([
      { type: "segment", stepId: "s1", segmentIndex: 2 },
      { type: "step-done", stepId: "s1" },
    ]);
    expect(await c.onUtterance(pcm)).toEqual([]);
  });

  test("setStep(step, 10) melanjutkan dari 10", async () => {
    const c = new Counter(new FakeScorer({ ab: GOOD }), cfg);
    c.setStep(step(), 10);
    expect(await c.onUtterance(pcm)).toEqual([{ type: "hit", stepId: "s1", count: 11 }]);
  });

  test("dua ucapan tumpang tindih pada step bersegmen: yang kedua tidak melempar galat", async () => {
    const c = new Counter(new FakeScorer({ p0: GOOD }), cfg);
    c.setStep(step({ repeat: 1, phonemes: undefined, segments: [{ arabic: "", latin: "", phonemes: "p0" }] }));
    const [a, b] = await Promise.all([c.onUtterance(pcm), c.onUtterance(pcm)]);
    expect(a).toEqual([
      { type: "segment", stepId: "s1", segmentIndex: 0 },
      { type: "step-done", stepId: "s1" },
    ]);
    expect(b).toEqual([]);
  });

  test("dua ucapan tumpang tindih pada step repeat: tidak melebihi repeat, step-done sekali", async () => {
    const c = new Counter(new FakeScorer({ ab: GOOD }), cfg);
    c.setStep(step({ repeat: 1 }));
    const [a, b] = await Promise.all([c.onUtterance(pcm), c.onUtterance(pcm)]);
    expect(a).toEqual([
      { type: "hit", stepId: "s1", count: 1 },
      { type: "step-done", stepId: "s1" },
    ]);
    expect(b).toEqual([]);
  });

  test("setStep pada step yang sama di tengah encode membuang hasil lama", async () => {
    const s = step();
    const c = new Counter(new FakeScorer({ ab: GOOD }), cfg);
    c.setStep(s, 0);
    const p = c.onUtterance(pcm);
    c.setStep(s, 5);
    expect(await p).toEqual([]);
    expect(await c.onUtterance(pcm)).toEqual([{ type: "hit", stepId: "s1", count: 6 }]);
  });
});

test("fonem pengulangan digabung tanpa spasi (spasi bukan token model)", async () => {
  const seen: string[] = [];
  const sc = new FakeScorer();
  const orig = sc.score.bind(sc);
  sc.score = (e, p) => (seen.push(p), orig(e, p));
  const c = new Counter(sc, cfg);
  c.setStep(step());
  await c.onUtterance(pcm);
  expect(seen).toEqual(["ab", "abab", "ababab"]);
});
