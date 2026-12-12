import { afterEach, describe, expect, test, vi } from "vitest";
import { createWorkerHandler } from "./recognizer.worker";
import { FROM_WORKER_KEYS, type FromWorker, type ToWorker } from "../lib/speech/protocol";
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
