// Recognizer Web Worker: audio -> resample to 16 kHz -> Segmenter -> Counter (Tilawa scorer on onnxruntime-web).
// Privacy (AGENTS.md rule 1): audio, features, transcripts and scores stay inside this worker. The only messages
// posted out are FromWorker; the only network request is the model download in getModel.
import * as ort from "onnxruntime-web/wasm";
import { getLevel } from "../content/levels";
import { RECOGNIZER_CONFIG } from "../lib/speech/config";
import { Counter, maxUtteranceMsForStep } from "../lib/speech/counter";
import { getModel } from "../lib/speech/model-cache";
import type { FromWorker, ToWorker } from "../lib/speech/protocol";
import { Resampler } from "../lib/speech/resample";
import { createScorer, type PhonemeScorer } from "../lib/speech/scorer";
import { Segmenter, type RecognizerConfig } from "../lib/speech/segmenter";

export type WorkerHandlerDeps = {
  post: (msg: FromWorker) => void;
  fetchModel: (url: string, onProgress: (loaded: number, total: number) => void) => Promise<Uint8Array>;
  createScorer: (model: Uint8Array, ortBase: string) => Promise<PhonemeScorer>;
  config?: RecognizerConfig;
  /** Clock in ms for throttling; defaults to performance.now(). */
  now?: () => number;
};

/** Minimum gap between `progress` messages; the final one (loaded === total) is always sent. */
const PROGRESS_INTERVAL_MS = 200;
/** Minimum gap between `level` messages (the mic meter does not need more). */
const LEVEL_INTERVAL_MS = 100;

function rms(pcm: Float32Array): number {
  if (pcm.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < pcm.length; i++) sum += pcm[i] * pcm[i];
  return Math.sqrt(sum / pcm.length);
}

/** Pure message handler (no Worker globals), so it can be tested with a fake scorer. */
export function createWorkerHandler(deps: WorkerHandlerDeps): (msg: ToWorker) => Promise<void> {
  const cfg: RecognizerConfig = deps.config ?? RECOGNIZER_CONFIG;
  const now = deps.now ?? (() => performance.now());
  let lastProgressAt = -Infinity;
  let lastLevelAt = -Infinity;
  const segmenter = new Segmenter(cfg);
  let counter: Counter | null = null;
  let loading: Promise<void> | null = null;
  let resampler: Resampler | null = null;
  let listening = false;
  let session = 0; // bumped by start/pause/stop; results of older utterances are dropped

  /** Drops every piece of audio held in this worker: partial utterance, resampler history, pending utterances. */
  function clearAudio() {
    segmenter.reset();
    resampler?.reset();
    counter?.clearAudio();
  }

  async function init(modelUrl: string, ortBase: string): Promise<void> {
    let model: Uint8Array;
    try {
      model = await deps.fetchModel(modelUrl, (loaded, total) => {
        const t = now();
        if (loaded !== total && t - lastProgressAt < PROGRESS_INTERVAL_MS) return;
        lastProgressAt = t;
        deps.post({ type: "progress", loaded, total });
      });
    } catch {
      deps.post({ type: "error", code: "model-download" });
      return;
    }
    try {
      counter = new Counter(await deps.createScorer(model, ortBase), cfg);
    } catch {
      deps.post({ type: "error", code: "model-load" });
      return;
    }
    deps.post({ type: "ready" });
  }

  async function onAudio(pcm: Float32Array, sampleRate: number): Promise<void> {
    if (!listening || !counter) return;
    const t = now();
    if (t - lastLevelAt >= LEVEL_INTERVAL_MS) {
      lastLevelAt = t;
      deps.post({ type: "level", rms: rms(pcm) });
    }
    if (!resampler || resampler.fromRate !== sampleRate) resampler = new Resampler(sampleRate, cfg.sampleRate);
    const utterances = segmenter.push(resampler.process(pcm));
    const mine = session;
    for (const u of utterances) {
      if (mine !== session) return; // paused/stopped meanwhile: do not queue more encodes
      const events = await counter.onUtterance(u);
      if (mine !== session) return;
      for (const e of events) deps.post(e);
    }
  }

  return async function handle(msg: ToWorker): Promise<void> {
    try {
      switch (msg.type) {
        case "init":
          if (counter) {
            deps.post({ type: "ready" });
            return;
          }
          loading ??= init(msg.modelUrl, msg.ortBase).finally(() => {
            loading = null;
          });
          await loading;
          return;
        case "start": {
          session++;
          clearAudio();
          const step = getLevel(msg.levelId)?.steps[msg.stepIndex];
          if (!counter || !step) {
            listening = false;
            deps.post({ type: "error", code: "internal" });
            return;
          }
          counter.setStep(step, msg.alreadyDone);
          segmenter.setMaxUtteranceMs(maxUtteranceMsForStep(step, cfg));
          listening = true;
          return;
        }
        case "audio":
          await onAudio(msg.pcm, msg.sampleRate);
          return;
        case "pause":
        case "stop":
          session++;
          listening = false;
          clearAudio();
          return;
      }
    } catch {
      deps.post({ type: "error", code: "internal" });
    }
  };
}

type WorkerScope = {
  postMessage(msg: FromWorker): void;
  onmessage: ((e: MessageEvent<ToWorker>) => void) | null;
  caches?: CacheStorage;
};

/** Stand-in when Cache Storage is unavailable (non-secure context): always a miss, put is a no-op. */
const noCache = {
  open: async () => ({ match: async () => undefined, put: async () => undefined, keys: async () => [], delete: async () => false }),
} as unknown as CacheStorage;

if (typeof globalThis !== "undefined" && "WorkerGlobalScope" in globalThis) {
  const scope = globalThis as unknown as WorkerScope;
  ort.env.wasm.wasmPaths = "/ort/";
  ort.env.wasm.numThreads = 1;
  const handle = createWorkerHandler({
    post: (msg) => scope.postMessage(msg),
    fetchModel: (url, onProgress) =>
      getModel({ url, cacheStorage: scope.caches ?? noCache, fetchFn: (...a) => fetch(...a), onProgress }),
    createScorer: (model, ortBase) => {
      ort.env.wasm.wasmPaths = ortBase;
      return createScorer(ort, model);
    },
  });
  scope.onmessage = (e) => void handle(e.data);
}
