import { MODEL_URL } from "./config";
import type { FromWorker, ToWorker } from "./protocol";
import type { Recorder, RecorderEndReason } from "./recorder";
import type { checkSupport } from "./support";

export type MicState =
  | "idle"
  | "downloading"
  | "loading-model"
  | "listening"
  | "paused"
  | "denied"
  | "unsupported"
  | "error";

type Listener = (s: MicState, e?: FromWorker) => void;
type StartArgs = { levelId: number; stepIndex: number; alreadyDone: number };

export type RecognizerClient = {
  readonly state: MicState;
  subscribe(fn: Listener): () => void;
  start(levelId: number, stepIndex?: number, alreadyDone?: number): Promise<void>;
  /** Mic off, worker buffers dropped. Resume with start(levelId, stepIndex, countSoFar). */
  pause(): void;
  stop(): void;
  /** stop() and terminate the worker (page unmount). */
  dispose(): void;
};

const DENIED_ERRORS = new Set(["NotAllowedError", "SecurityError", "PermissionDeniedError"]);

/**
 * Main-thread side of the recognizer: support check -> mic -> worker (model download/load) -> listening.
 * The worker is created lazily on the first start(), so nothing runs during SSR, and kept for later starts so the
 * model loads once per page.
 */
export function createRecognizerClient(deps: {
  workerFactory: () => Worker;
  recorder: Recorder;
  support: typeof checkSupport;
}): RecognizerClient {
  let state: MicState = "idle";
  const listeners = new Set<Listener>();
  let worker: Worker | null = null;
  let model: "none" | "loading" | "ready" = "none";
  let pending: StartArgs | null = null; // start to send once the model is ready
  let session = 0; // bumped by start/pause/stop; stale async work checks it
  let micOn = false;

  function notify(e?: FromWorker) {
    for (const fn of [...listeners]) fn(state, e);
  }

  function setState(s: MicState) {
    if (s === state) return;
    state = s;
    notify();
  }

  function post(msg: ToWorker, transfer?: Transferable[]) {
    if (!worker) return;
    if (transfer) worker.postMessage(msg, transfer);
    else worker.postMessage(msg);
  }

  function micOff() {
    if (!micOn) return;
    micOn = false;
    deps.recorder.stop();
  }

  function onMessage(e: MessageEvent<FromWorker>) {
    const msg = e.data;
    switch (msg.type) {
      case "progress":
        if (state === "downloading" || state === "loading-model") {
          setState(msg.total > 0 && msg.loaded >= msg.total ? "loading-model" : "downloading");
        }
        break;
      case "ready":
        model = "ready";
        if (pending) {
          post({ type: "start", ...pending });
          pending = null;
          setState("listening");
        }
        break;
      case "error":
        if (msg.code !== "internal") model = "none";
        pending = null;
        session++;
        micOff();
        post({ type: "stop" });
        setState("error");
        break;
    }
    notify(msg);
  }

  function ensureWorker(): Worker {
    if (!worker) {
      worker = deps.workerFactory();
      worker.onmessage = onMessage;
      worker.onerror = () => {
        model = "none";
        pending = null;
        session++;
        micOff();
        setState("error");
      };
    }
    return worker;
  }

  function onPcm(pcm: Float32Array, sampleRate: number) {
    if (state !== "listening") return;
    post({ type: "audio", pcm, sampleRate }, [pcm.buffer]);
  }

  function onRecorderEnd(reason: RecorderEndReason) {
    micOff(); // the recorder already released the mic; stop() again is harmless and guarantees it
    session++;
    pending = null;
    if (reason === "hidden") {
      post({ type: "pause" });
      setState("paused");
    } else {
      post({ type: "stop" });
      setState("denied");
    }
  }

  async function start(levelId: number, stepIndex = 0, alreadyDone = 0): Promise<void> {
    const args: StartArgs = { levelId, stepIndex, alreadyDone };

    if (micOn && state === "listening") {
      post({ type: "start", ...args }); // switch step while listening
      return;
    }
    if (micOn && (state === "downloading" || state === "loading-model")) {
      pending = args;
      return;
    }

    const mine = ++session;
    const support = await deps.support();
    if (mine !== session) return;
    if (!support.ok) {
      setState("unsupported");
      return;
    }

    try {
      micOn = true;
      await deps.recorder.start(onPcm, onRecorderEnd);
    } catch (err) {
      micOn = false;
      if (mine !== session) return;
      const name = (err as { name?: unknown } | null)?.name;
      setState(typeof name === "string" && DENIED_ERRORS.has(name) ? "denied" : "error");
      return;
    }
    if (mine !== session) {
      micOff();
      return;
    }

    ensureWorker();
    if (model === "ready") {
      post({ type: "start", ...args });
      setState("listening");
      return;
    }
    pending = args;
    if (model === "none") {
      model = "loading";
      post({ type: "init", modelUrl: MODEL_URL, ortBase: "/ort/" });
    }
    setState("loading-model");
  }

  function pause() {
    session++;
    pending = null;
    micOff();
    post({ type: "pause" });
    if (state !== "idle" && state !== "denied" && state !== "unsupported" && state !== "error") setState("paused");
  }

  function stop() {
    session++;
    pending = null;
    micOff();
    post({ type: "stop" });
    setState("idle");
  }

  return {
    get state() {
      return state;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    start,
    pause,
    stop,
    dispose() {
      stop();
      worker?.terminate();
      worker = null;
      model = "none";
    },
  };
}
