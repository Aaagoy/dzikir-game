import { describe, expect, test, vi } from "vitest";
import { Counter, maxUtteranceMsForStep } from "./counter";
import { RECOGNIZER_CONFIG } from "./config";
import type { Encoded, PhonemeScorer } from "./scorer";
import type { Utterance } from "./segmenter";
import type { LevelStep } from "../../content/types";
import { getLevel } from "../../content/levels";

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

const pcm: Utterance = { pcm: new Float32Array(16000), startMs: 0, endMs: 1000 };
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

/**
 * Scorer that knows which pieces of audio it was given: a piece is a constant-valued PCM block, and encode() records
 * the run of piece values ("1", "1,2", ...). `fn(audio, phonemes)` decides the score.
 */
class AudioScorer implements PhonemeScorer {
  audios: string[] = [];
  lengths: number[] = [];
  gate: Promise<void> | null = null;
  constructor(public fn: (audio: string, phonemes: string) => number) {}
  async encode(pcm16k: Float32Array): Promise<Encoded> {
    const runs: number[] = [];
    for (const v of pcm16k) if (runs.at(-1) !== v) runs.push(v);
    const audio = runs.join(",");
    this.audios.push(audio);
    this.lengths.push(pcm16k.length);
    if (this.gate) await this.gate;
    return { frames: 1, audio } as unknown as Encoded;
  }
  score(e: Encoded, phonemes: string): number {
    return this.fn((e as unknown as { audio: string }).audio, phonemes);
  }
  isValidPhonemes(): boolean {
    return true;
  }
}

/** A piece of audio with value `v` from startMs, `ms` long. */
const piece = (v: number, startMs: number, ms = 500): Utterance => ({
  pcm: new Float32Array((ms * 16000) / 1000).fill(v),
  startMs,
  endMs: startMs + ms,
});

const table = (t: Record<string, number>) => (audio: string, phonemes: string) => t[`${audio}|${phonemes}`] ?? BAD;

describe("Counter: menggabung ucapan yang terpotong jeda", () => {
  test("frasa terpotong jadi 3 ucapan dengan jeda pendek → dihitung 1", async () => {
    const sc = new AudioScorer(table({ "1,2,3|ab": GOOD }));
    const c = new Counter(sc, cfg);
    c.setStep(step({ repeat: 3 }));
    expect(await c.onUtterance(piece(1, 0))).toEqual([]);
    expect(await c.onUtterance(piece(2, 800))).toEqual([]);
    expect(await c.onUtterance(piece(3, 1600))).toEqual([{ type: "hit", stepId: "s1", count: 1 }]);
    expect(sc.audios).toContain("1,2,3");
  });

  test("gabungan terpanjang dicoba dulu; satu encode gabungan cukup kalau cocok", async () => {
    const sc = new AudioScorer(table({ "1,2,3|ab": GOOD }));
    const c = new Counter(sc, cfg);
    c.setStep(step());
    await c.onUtterance(piece(1, 0));
    await c.onUtterance(piece(2, 800));
    sc.audios = [];
    await c.onUtterance(piece(3, 1600));
    expect(sc.audios).toEqual(["3", "1,2,3"]);
  });

  test("awalan sampah (batuk) tidak menghalangi: gabungan yang lebih pendek juga dicoba", async () => {
    const sc = new AudioScorer(table({ "2,3|ab": GOOD }));
    const c = new Counter(sc, cfg);
    c.setStep(step());
    await c.onUtterance(piece(9, 0));
    await c.onUtterance(piece(2, 800));
    expect(await c.onUtterance(piece(3, 1600))).toEqual([{ type: "hit", stepId: "s1", count: 1 }]);
  });

  test("jeda panjang (> maxJoinGapMs) tidak digabung", async () => {
    const sc = new AudioScorer(table({ "1,2|ab": GOOD }));
    const c = new Counter(sc, cfg);
    c.setStep(step());
    expect(await c.onUtterance(piece(1, 0))).toEqual([]);
    expect(await c.onUtterance(piece(2, 500 + cfg.maxJoinGapMs + 100))).toEqual([]);
    expect(sc.audios).not.toContain("1,2");
  });

  test("audio yang sudah terhitung tidak pernah digabung lagi (tidak dobel)", async () => {
    const sc = new AudioScorer(table({ "1|ab": GOOD, "1,2|ab": GOOD }));
    const c = new Counter(sc, cfg);
    c.setStep(step());
    expect(await c.onUtterance(piece(1, 0))).toEqual([{ type: "hit", stepId: "s1", count: 1 }]);
    expect(await c.onUtterance(piece(2, 800))).toEqual([]);
    expect(sc.audios).not.toContain("1,2");
  });

  test("bagian dari gabungan yang sudah cocok tidak dipakai lagi untuk ucapan berikutnya", async () => {
    const sc = new AudioScorer(table({ "1,2|ab": GOOD, "1,2,3|ab": GOOD, "2,3|ab": GOOD }));
    const c = new Counter(sc, cfg);
    c.setStep(step());
    await c.onUtterance(piece(1, 0));
    expect(await c.onUtterance(piece(2, 800))).toEqual([{ type: "hit", stepId: "s1", count: 1 }]);
    expect(await c.onUtterance(piece(3, 1600))).toEqual([]);
    expect(sc.audios.filter((a) => a.includes(",3"))).toEqual([]);
  });

  test("gabungan yang melebihi batas panjang step tidak dicoba", async () => {
    const short = { ...cfg, maxUtteranceMs: 2000 }; // "ab" = 2 phonemes, so the step limit is 2000 ms
    const sc = new AudioScorer(table({ "1,2|ab": GOOD }));
    const c = new Counter(sc, short);
    c.setStep(step());
    await c.onUtterance(piece(1, 0, 1500));
    expect(await c.onUtterance(piece(2, 1700, 1500))).toEqual([]);
    expect(sc.audios).toEqual(["1", "2"]);
  });

  test("ucapan tertunda paling banyak maxPendingUtterances", async () => {
    const sc = new AudioScorer(() => BAD);
    const c = new Counter(sc, { ...cfg, maxPendingUtterances: 2 });
    c.setStep(step());
    for (let i = 1; i <= 4; i++) await c.onUtterance(piece(i, (i - 1) * 600));
    sc.audios = [];
    await c.onUtterance(piece(5, 2400));
    expect(sc.audios).toEqual(["5", "3,4,5", "4,5"]);
  });

  test("setStep dan clearAudio membuang ucapan tertunda", async () => {
    const sc = new AudioScorer(table({ "1,2|ab": GOOD }));
    const c = new Counter(sc, cfg);
    c.setStep(step());
    await c.onUtterance(piece(1, 0));
    c.setStep(step());
    expect(await c.onUtterance(piece(2, 800))).toEqual([]);
    await c.onUtterance(piece(1, 1600));
    c.clearAudio();
    expect(await c.onUtterance(piece(2, 2400))).toEqual([]);
    expect(sc.audios).not.toContain("1,2");
  });

  test("gabungan juga dipakai untuk pengulangan k: 2 bacaan terpotong jeda → count 2", async () => {
    const sc = new AudioScorer(table({ "1,2|abab": GOOD }));
    const c = new Counter(sc, cfg);
    c.setStep(step());
    await c.onUtterance(piece(1, 0));
    expect(await c.onUtterance(piece(2, 800))).toEqual([{ type: "hit", stepId: "s1", count: 2 }]);
  });
});

describe("Counter: step bersegmen", () => {
  const segStep = (n: number) =>
    step({
      repeat: 1,
      phonemes: undefined,
      segments: Array.from({ length: n }, (_, i) => ({ arabic: "", latin: "", phonemes: `p${i}` })),
    });

  test("dua segmen dibaca dalam satu ucapan → maju 2 (dua event segment berurutan)", async () => {
    const sc = new AudioScorer(table({ "1|p0p1": GOOD }));
    const c = new Counter(sc, cfg);
    c.setStep(segStep(3));
    expect(await c.onUtterance(piece(1, 0))).toEqual([
      { type: "segment", stepId: "s1", segmentIndex: 0 },
      { type: "segment", stepId: "s1", segmentIndex: 1 },
    ]);
    sc.fn = table({ "2|p2": GOOD });
    expect(await c.onUtterance(piece(2, 800))).toEqual([
      { type: "segment", stepId: "s1", segmentIndex: 2 },
      { type: "step-done", stepId: "s1" },
    ]);
  });

  test("dua segmen terakhir dalam satu ucapan → step-done", async () => {
    const sc = new AudioScorer(table({ "1|p0p1": GOOD }));
    const c = new Counter(sc, cfg);
    c.setStep(segStep(2));
    expect(await c.onUtterance(piece(1, 0))).toEqual([
      { type: "segment", stepId: "s1", segmentIndex: 0 },
      { type: "segment", stepId: "s1", segmentIndex: 1 },
      { type: "step-done", stepId: "s1" },
    ]);
  });

  test("skor segmen tunggal lebih tinggi dari pasangan → maju 1", async () => {
    const sc = new AudioScorer(table({ "1|p0": -0.2, "1|p0p1": -1.5 }));
    const c = new Counter(sc, cfg);
    c.setStep(segStep(3));
    expect(await c.onUtterance(piece(1, 0))).toEqual([{ type: "segment", stepId: "s1", segmentIndex: 0 }]);
  });

  test("jeda di tengah satu segmen → potongannya digabung dan segmen dihitung", async () => {
    const sc = new AudioScorer(table({ "1,2|p0": GOOD }));
    const c = new Counter(sc, cfg);
    c.setStep(segStep(3));
    expect(await c.onUtterance(piece(1, 0))).toEqual([]);
    expect(await c.onUtterance(piece(2, 800))).toEqual([{ type: "segment", stepId: "s1", segmentIndex: 0 }]);
  });
});

describe("Counter: pembatalan sebelum encode", () => {
  test("ucapan yang mengantre dilewati (tanpa encode) setelah setStep", async () => {
    const sc = new AudioScorer(() => GOOD);
    let release!: () => void;
    sc.gate = new Promise((r) => (release = r));
    const c = new Counter(sc, cfg);
    c.setStep(step());
    const a = c.onUtterance(piece(1, 0));
    const b = c.onUtterance(piece(2, 800));
    await vi.waitFor(() => expect(sc.audios).toEqual(["1"])); // first encode is running
    c.setStep(step());
    release();
    expect(await a).toEqual([]);
    expect(await b).toEqual([]);
    expect(sc.audios).toEqual(["1"]); // the queued utterance was never encoded
  });

  test("clearAudio juga membatalkan ucapan yang mengantre", async () => {
    const sc = new AudioScorer(() => GOOD);
    const c = new Counter(sc, cfg);
    c.setStep(step());
    const a = c.onUtterance(piece(1, 0));
    c.clearAudio();
    expect(await a).toEqual([]);
    expect(sc.audios).toEqual([]);
  });
});

describe("Counter: antrean ucapan (HP lebih lambat dari bacaan)", () => {
  /** Holds the first encode until release(), so later utterances queue up behind it. */
  function gated(fn: (audio: string, phonemes: string) => number) {
    const sc = new AudioScorer(fn);
    let release!: () => void;
    sc.gate = new Promise((r) => (release = r));
    return { sc, release: () => release() };
  }

  /** Utterance 1 starts encoding (and holds), then the others arrive while it runs. */
  async function feed(c: Counter, sc: AudioScorer, n: number) {
    const first = c.onUtterance(piece(1, 0));
    await vi.waitFor(() => expect(sc.audios).toEqual(["1"]));
    const rest = Array.from({ length: n - 1 }, (_, i) => c.onUtterance(piece(i + 2, (i + 1) * 800)));
    return [first, ...rest];
  }

  test("drops the oldest queued utterance when the queue is full", async () => {
    expect(RECOGNIZER_CONFIG.maxQueuedUtterances).toBe(3);
    const { sc, release } = gated(() => GOOD);
    const c = new Counter(sc, cfg);
    c.setStep(step());
    const results = await feed(c, sc, 5); // 1 is encoding, 2..4 wait, 5 pushes 2 out
    expect(await results[1]).toEqual([]); // dropped before the gate opens
    release();

    expect(await Promise.all(results)).toEqual([
      [{ type: "hit", stepId: "s1", count: 1 }],
      [],
      [{ type: "hit", stepId: "s1", count: 2 }],
      [{ type: "hit", stepId: "s1", count: 3 }],
      [{ type: "hit", stepId: "s1", count: 4 }],
    ]);
    expect(sc.audios).toEqual(["1", "3", "4", "5"]); // 2 was never encoded
  });

  test("does not try joins while utterances are queued", async () => {
    const { sc, release } = gated(() => BAD);
    const c = new Counter(sc, cfg);
    c.setStep(step());
    const results = await feed(c, sc, 3);
    release();
    await Promise.all(results);

    // 2 is scored alone (3 still waits); 3 comes last with an empty queue, so joins are tried again.
    expect(sc.audios).toEqual(["1", "2", "3", "1,2,3", "2,3"]);
  });

  test("ucapan yang dibuang memutus gabungan: audio sebelum dan sesudahnya tidak disambung", async () => {
    const { sc, release } = gated(() => BAD);
    const c = new Counter(sc, cfg);
    c.setStep(step());
    const results = await feed(c, sc, 5);
    release();
    await Promise.all(results);

    expect(sc.audios).toEqual(["1", "3", "4", "5", "3,4,5", "4,5"]);
  });
});

describe("maxUtteranceMsForStep", () => {
  test("frasa pendek → batas bawaan config", () => {
    expect(maxUtteranceMsForStep(step({ phonemes: "a".repeat(16) }), cfg)).toBe(cfg.maxUtteranceMs);
  });

  test("frasa panjang → jumlah fonem × msPerPhoneme (Lv8: 131 fonem > 8 detik)", () => {
    const lv8 = getLevel(8)!.steps[0];
    const ms = maxUtteranceMsForStep(lv8, cfg);
    expect(ms).toBeGreaterThan(8000);
    expect(ms).toBe([...lv8.phonemes!].length * cfg.msPerPhoneme);
  });

  test("step bersegmen → segmen terpanjang", () => {
    const s = step({
      phonemes: undefined,
      segments: [10, 80, 20].map((n) => ({ arabic: "", latin: "", phonemes: "a".repeat(n) })),
    });
    expect(maxUtteranceMsForStep(s, cfg)).toBe(80 * cfg.msPerPhoneme);
  });

  test("ucapan panjang (12 detik) untuk step panjang diencode utuh dan dihitung 1", async () => {
    const sc = new AudioScorer(table({ "1|ab": GOOD }));
    const c = new Counter(sc, cfg);
    c.setStep(getLevel(3)!.steps[1]); // lv3-tahlil, 102 phonemes
    sc.fn = (audio) => (audio === "1" ? GOOD : BAD);
    expect(await c.onUtterance(piece(1, 0, 12000))).toEqual([
      { type: "hit", stepId: "lv3-tahlil", count: 1 },
      { type: "step-done", stepId: "lv3-tahlil" },
    ]);
    expect(sc.lengths).toEqual([12 * 16000]);
  });
});
