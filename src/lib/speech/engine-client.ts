import { MODEL_URL } from "./config";
import type { FromWorker, ToWorker } from "./protocol";
import type { Recorder, RecorderEndReason } from "./recorder";
import type { checkSupport, UnsupportedReason } from "./support";

export type MicState =
  | "idle"
  | "downloading"
  | "loading-model"
  | "listening"
  | "paused"
  | "denied"
  /** The mic was on and its track ended on its own (device unplugged, OS interruption). start() again to recover. */
  | "mic-lost"
  | "unsupported"
  | "error";

type Listener = (s: MicState, e?: FromWorker) => void;
type StartArgs = { levelId: number; stepIndex: number; alreadyDone: number };

export type RecognizerClient = {
  readonly state: MicState;
  /**
   * True from start() until the mic is on (or start failed/was cancelled). A start() meanwhile does not ask for the mic
   * again; its args replace the earlier ones and are used once the mic is on (the last one wins).
   */
  readonly starting: boolean;
  /** Why the state is "unsupported" (null otherwise), so the page can say what to do. */
  readonly unsupportedReason: UnsupportedReason | null;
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
  let micOn = false; // only changed by the current session
  let recorderOwner = 0; // session that last called recorder.start()
  let starting = false;
  let latest: StartArgs | null = null; // args of the newest start() while starting
  let unsupportedReason: UnsupportedReason | null = null;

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

  function setStarting(v: boolean) {
    if (v === starting) return;
    starting = v;
    notify();
  }

  /** Invalidates any in-flight start(); its later steps see a stale session and leave the mic alone. */
  function cancelStart() {
    session++;
    pending = null;
    latest = null;
    setStarting(false);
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
        cancelStart();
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
        // The worker may be broken: drop it so the next start() spawns a fresh one.
        worker?.terminate();
        worker = null;
        model = "none";
        cancelStart();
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
    cancelStart();
    if (reason === "hidden") {
      post({ type: "pause" });
      setState("paused");
    } else {
      // The track ended after the mic was on; a refused permission rejects getUserMedia instead (startMic: "denied").
      post({ type: "stop" });
      setState("mic-lost");
    }
  }

  /** Support check + mic. Leaves micOn true only if this session still owns a running recorder. */
  async function startMic(mine: number): Promise<void> {
    const support = await deps.support();
    if (mine !== session) return;
    unsupportedReason = support.ok ? null : support.reason;
    if (!support.ok) {
      setState("unsupported");
      return;
    }

    recorderOwner = mine;
    micOn = true;
    try {
      await deps.recorder.start(onPcm, (reason) => {
        if (recorderOwner === mine) onRecorderEnd(reason);
      });
    } catch (err) {
      if (mine !== session) return; // cancelled meanwhile; a newer session may own the mic now
      micOn = false;
      const name = (err as { name?: unknown } | null)?.name;
      setState(typeof name === "string" && DENIED_ERRORS.has(name) ? "denied" : "error");
      return;
    }
    // Cancelled while getUserMedia was pending: release the mic only if no newer start() took the recorder.
    if (mine !== session && recorderOwner === mine) deps.recorder.stop();
  }

  async function start(levelId: number, stepIndex = 0, alreadyDone = 0): Promise<void> {
    let args: StartArgs = { levelId, stepIndex, alreadyDone };

    if (micOn && state === "listening") {
      post({ type: "start", ...args }); // switch step while listening
      return;
    }
    if (micOn && (state === "downloading" || state === "loading-model")) {
      pending = args;
      return;
    }

    if (starting) {
      latest = args; // a start is already in flight (double click, or the step changed meanwhile)
      return;
    }

    const mine = ++session;
    latest = args;
    setStarting(true);
    try {
      await startMic(mine);
    } finally {
      if (mine === session) setStarting(false);
    }
    if (mine !== session) return;
    args = latest ?? args;
    latest = null;
    if (!micOn) return;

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
    cancelStart();
    micOff();
    post({ type: "pause" });
    const keep: MicState[] = ["idle", "denied", "mic-lost", "unsupported", "error"]; // the page still shows why
    if (!keep.includes(state)) setState("paused");
  }

  function stop() {
    cancelStart();
    micOff();
    post({ type: "stop" });
    setState("idle");
  }

  return {
    get state() {
      return state;
    },
    get starting() {
      return starting;
    },
    get unsupportedReason() {
      return unsupportedReason;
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
