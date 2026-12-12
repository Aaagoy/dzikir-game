// Messages between the main thread and recognizer.worker.ts (ARCHITECTURE §7.1).
// Privacy: FromWorker is the only thing that leaves the worker. It never carries audio, features, transcripts or
// scores; `level.rms` is one number for the mic meter.

export type ToWorker =
  | { type: "init"; modelUrl: string; ortBase: "/ort/" }
  | { type: "start"; levelId: number; stepIndex: number; alreadyDone: number }
  | { type: "audio"; pcm: Float32Array; sampleRate: number }
  | { type: "pause" }
  | { type: "stop" };

export type FromWorker =
  | { type: "progress"; loaded: number; total: number }
  | { type: "ready" }
  | { type: "hit"; stepId: string; count: number }
  | { type: "segment"; stepId: string; segmentIndex: number }
  | { type: "step-done"; stepId: string }
  | { type: "level"; rms: number }
  | { type: "error"; code: "model-download" | "model-load" | "internal" };

/** Exact keys allowed on each FromWorker message, used by the privacy test. */
export const FROM_WORKER_KEYS: { readonly [T in FromWorker["type"]]: readonly string[] } = {
  progress: ["type", "loaded", "total"],
  ready: ["type"],
  hit: ["type", "stepId", "count"],
  segment: ["type", "stepId", "segmentIndex"],
  "step-done": ["type", "stepId"],
  level: ["type", "rms"],
  error: ["type", "code"],
};
