import { afterEach, describe, expect, test, vi } from "vitest";
import { createWorkerHandler } from "./recognizer.worker";
import { FROM_WORKER_KEYS, type FromWorker, type ToWorker } from "../lib/speech/protocol";
import { Counter } from "../lib/speech/counter";
import { Segmenter } from "../lib/speech/segmenter";
import type { Encoded, PhonemeScorer } from "../lib/speech/scorer";

const fakeScorer: PhonemeScorer = {
  encode: async () => ({ frames: 1 }) as unknown as Encoded,
  score: () => 0, // every utterance matches
  isValidPhonemes: () => true,
};

function tone(seconds: number, rate: number, amp: number): Float32Array {
  return Float32Array.from({ length: Math.round(seconds * rate) }, (_, i) => amp * Math.sin((2 * Math.PI * 220 * i) / rate));
}

function setup(over: Partial<Parameters<typeof createWorkerHandler>[0]> = {}) {
  const posted: FromWorker[] = [];
  const handle = createWorkerHandler({
    post: (m) => posted.push(m),
    fetchModel: async (_url, onProgress) => {
      onProgress(50, 100);
      onProgress(100, 100);
      return new Uint8Array(100);
    },
    createScorer: async () => fakeScorer,
    ...over,
  });
  return { posted, handle };
}

const init: ToWorker = { type: "init", modelUrl: "/models/x.onnx", ortBase: "/ort/" };
const utterance = (rate: number) => [tone(0.6, rate, 0.5), new Float32Array(Math.round(0.5 * rate))];

afterEach(() => vi.restoreAllMocks());

describe("recognizer worker handler", () => {
  test("init → progress lalu ready", async () => {
    const { posted, handle } = setup();
    await handle(init);
    expect(posted).toEqual([
      { type: "progress", loaded: 50, total: 100 },
      { type: "progress", loaded: 100, total: 100 },
      { type: "ready" },
    ]);
  });

  test("progress is throttled to 200ms with a final message", async () => {
    let t = 0;
    const { posted, handle } = setup({
      now: () => t,
      fetchModel: async (_url, onProgress) => {
        const ticks = [[0, 10], [50, 20], [199, 30], [200, 40], [250, 50], [399, 60], [400, 70], [450, 100]];
        for (const [at, loaded] of ticks) {
          t = at;
          onProgress(loaded, 100);
        }
        return new Uint8Array(100);
      },
    });
    await handle(init);

    expect(posted.filter((m) => m.type === "progress")).toEqual(
      [10, 40, 70, 100].map((loaded) => ({ type: "progress", loaded, total: 100 })),
    );
  });

  test("level messages at most every 100ms", async () => {
    let t = 0;
    const { posted, handle } = setup({ now: () => t });
    await handle(init);
    await handle({ type: "start", levelId: 1, stepIndex: 0, alreadyDone: 0 });
    for (const at of [0, 50, 99, 100, 150, 199, 230]) {
      t = at;
      await handle({ type: "audio", pcm: new Float32Array(1600), sampleRate: 16000 });
    }

    expect(posted.filter((m) => m.type === "level")).toHaveLength(3); // at 0, 100 and 230
  });

  test("ucapan 48 kHz → resample → segmen → hit", async () => {
    const { posted, handle } = setup();
    await handle(init);
    await handle({ type: "start", levelId: 1, stepIndex: 0, alreadyDone: 0 });
    for (const pcm of utterance(48000)) await handle({ type: "audio", pcm, sampleRate: 48000 });

    expect(posted).toContainEqual({ type: "hit", stepId: "lv1-tasbih", count: 1 });
    expect(posted.some((m) => m.type === "level")).toBe(true);
  });

  test("audio sebelum start diabaikan", async () => {
    const { posted, handle } = setup();
    await handle(init);
    for (const pcm of utterance(16000)) await handle({ type: "audio", pcm, sampleRate: 16000 });
    expect(posted.filter((m) => m.type !== "progress" && m.type !== "ready")).toEqual([]);
  });

  test("pause dan stop memanggil segmenter.reset()", async () => {
    const reset = vi.spyOn(Segmenter.prototype, "reset");
    const { handle } = setup();
    await handle(init);
    await handle({ type: "start", levelId: 1, stepIndex: 0, alreadyDone: 0 });
    reset.mockClear();

    await handle({ type: "pause" });
    expect(reset).toHaveBeenCalledTimes(1);
    await handle({ type: "stop" });
    expect(reset).toHaveBeenCalledTimes(2);
  });

  test("pause dan stop membuang ucapan tertunda di Counter (clearAudio)", async () => {
    const clear = vi.spyOn(Counter.prototype, "clearAudio");
    const { handle } = setup();
    await handle(init);
    await handle({ type: "start", levelId: 1, stepIndex: 0, alreadyDone: 0 });
    clear.mockClear();

    await handle({ type: "pause" });
    expect(clear).toHaveBeenCalledTimes(1);
    await handle({ type: "stop" });
    expect(clear).toHaveBeenCalledTimes(2);
  });

  test("step panjang (Lv3 tahlil): bacaan 10 detik tanpa jeda diencode utuh, tidak dipotong di 8 detik", async () => {
    const lengths: number[] = [];
    const scorer: PhonemeScorer = { ...fakeScorer, encode: async (pcm) => (lengths.push(pcm.length), { frames: 1 } as unknown as Encoded) };
    const { posted, handle } = setup({ createScorer: async () => scorer });
    await handle(init);
    await handle({ type: "start", levelId: 3, stepIndex: 1, alreadyDone: 0 });
    await handle({ type: "audio", pcm: tone(10, 16000, 0.5), sampleRate: 16000 });
    await handle({ type: "audio", pcm: new Float32Array(8000), sampleRate: 16000 });

    expect(lengths).toHaveLength(1);
    expect(lengths[0]).toBeGreaterThanOrEqual(10 * 16000);
    expect(posted).toContainEqual({ type: "hit", stepId: "lv3-tahlil", count: 1 });
  });

  test("ucapan yang mengantre saat pause tidak diencode", async () => {
    let encodes = 0;
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const scorer: PhonemeScorer = {
      ...fakeScorer,
      encode: async () => {
        encodes++;
        await gate;
        return { frames: 1 } as unknown as Encoded;
      },
      score: () => -99, // nothing matches, so every utterance would be tried
    };
    const { posted, handle } = setup({ createScorer: async () => scorer });
    await handle(init);
    await handle({ type: "start", levelId: 1, stepIndex: 0, alreadyDone: 0 });
    const a = handle({ type: "audio", pcm: Float32Array.of(...tone(0.6, 16000, 0.5), ...new Float32Array(8000)), sampleRate: 16000 });
    const b = handle({ type: "audio", pcm: Float32Array.of(...tone(0.6, 16000, 0.5), ...new Float32Array(8000)), sampleRate: 16000 });
    await vi.waitFor(() => expect(encodes).toBe(1));
    await handle({ type: "pause" });
    release();
    await Promise.all([a, b]);

    expect(encodes).toBe(1);
    expect(posted.some((m) => m.type === "hit")).toBe(false);
  });

  test("ucapan yang terpotong oleh pause tidak dihitung setelah start lagi", async () => {
    const { posted, handle } = setup();
    await handle(init);
    await handle({ type: "start", levelId: 1, stepIndex: 0, alreadyDone: 0 });
    await handle({ type: "audio", pcm: tone(0.6, 16000, 0.5), sampleRate: 16000 });
    await handle({ type: "pause" });
    await handle({ type: "start", levelId: 1, stepIndex: 0, alreadyDone: 0 });
    await handle({ type: "audio", pcm: new Float32Array(8000), sampleRate: 16000 });

    expect(posted.some((m) => m.type === "hit")).toBe(false);
  });

  test("gagal unduh → error model-download; gagal muat → error model-load", async () => {
    const a = setup({ fetchModel: async () => Promise.reject(new Error("net")) });
    await a.handle(init);
    expect(a.posted.at(-1)).toEqual({ type: "error", code: "model-download" });

    const b = setup({ createScorer: async () => Promise.reject(new Error("bad model")) });
    await b.handle(init);
    expect(b.posted.at(-1)).toEqual({ type: "error", code: "model-load" });
  });

  test("level/step tidak ada → error internal", async () => {
    const { posted, handle } = setup();
    await handle(init);
    await handle({ type: "start", levelId: 99, stepIndex: 0, alreadyDone: 0 });
    expect(posted.at(-1)).toEqual({ type: "error", code: "internal" });
  });

  test("privasi: setiap pesan yang dikirim hanya tipe FromWorker dengan kunci yang diizinkan dan nilai skalar", async () => {
    const { posted, handle } = setup();
    const script: ToWorker[] = [
      init,
      { type: "start", levelId: 5, stepIndex: 0, alreadyDone: 0 },
      ...utterance(44100).map((pcm): ToWorker => ({ type: "audio", pcm, sampleRate: 44100 })),
      { type: "pause" },
      { type: "start", levelId: 1, stepIndex: 0, alreadyDone: 32 },
      ...utterance(48000).map((pcm): ToWorker => ({ type: "audio", pcm, sampleRate: 48000 })),
      { type: "stop" },
      { type: "start", levelId: 99, stepIndex: 0, alreadyDone: 0 },
    ];
    for (const m of script) await handle(m);

    const types = new Set(posted.map((m) => m.type));
    expect(types).toEqual(new Set(["progress", "ready", "level", "segment", "hit", "step-done", "error"]));
    for (const m of posted) {
      const allowed = FROM_WORKER_KEYS[m.type];
      expect(allowed, `unknown message type ${m.type}`).toBeDefined();
      expect(Object.keys(m).sort()).toEqual([...allowed].sort());
      for (const v of Object.values(m)) expect(["string", "number"]).toContain(typeof v);
    }
  });
});
