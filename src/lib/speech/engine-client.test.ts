import { describe, expect, test, vi } from "vitest";
import { createRecognizerClient, type MicState } from "./engine-client";
import type { FromWorker, ToWorker } from "./protocol";
import type { Recorder, RecorderEndReason } from "./recorder";
import type { checkSupport } from "./support";

class FakeWorker {
  posted: ToWorker[] = [];
  transfers: (Transferable[] | undefined)[] = [];
  onmessage: ((e: MessageEvent<FromWorker>) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  terminate = vi.fn();
  postMessage(msg: ToWorker, transfer?: Transferable[]) {
    this.posted.push(msg);
    this.transfers.push(transfer);
  }
  emit(msg: FromWorker) {
    this.onmessage?.({ data: msg } as MessageEvent<FromWorker>);
  }
  types() {
    return this.posted.map((m) => m.type);
  }
}

class FakeRecorder implements Recorder {
  onPcm: ((pcm: Float32Array, rate: number) => void) | null = null;
  onEnd: ((r: RecorderEndReason) => void) | null = null;
  failWith: unknown = null;
  stop = vi.fn();
  start = vi.fn(async (onPcm: (pcm: Float32Array, rate: number) => void, onEnd?: (r: RecorderEndReason) => void) => {
    if (this.failWith) throw this.failWith;
    this.onPcm = onPcm;
    this.onEnd = onEnd ?? null;
  });
}

const supported: typeof checkSupport = async () => ({ ok: true });

function setup(support: typeof checkSupport = supported) {
  const worker = new FakeWorker();
  const recorder = new FakeRecorder();
  const workerFactory = vi.fn(() => worker as unknown as Worker);
  const client = createRecognizerClient({ workerFactory, recorder, support });
  const states: MicState[] = [];
  client.subscribe((s) => {
    if (states.at(-1) !== s) states.push(s);
  });
  return { worker, recorder, workerFactory, client, states };
}

describe("createRecognizerClient", () => {
  test("permission error on getUserMedia stays denied", async () => {
    const { client, recorder, workerFactory } = setup();
    recorder.failWith = new DOMException("Permission denied", "NotAllowedError");

    await client.start(1);

    expect(client.state).toBe("denied");
    expect(workerFactory).not.toHaveBeenCalled();
  });

  test("track ended after listening gives mic-lost", async () => {
    const { client, recorder, worker } = setup();
    await client.start(1);
    worker.emit({ type: "ready" });
    expect(client.state).toBe("listening");

    recorder.onEnd!("track-ended");

    expect(client.state).toBe("mic-lost");
    expect(recorder.stop).toHaveBeenCalled();
    expect(worker.types()).toContain("stop");

    client.pause(); // the mic is already off: the page keeps showing why
    expect(client.state).toBe("mic-lost");

    await client.start(1, 0, 4); // reconnected, start again
    expect(recorder.start).toHaveBeenCalledTimes(2);
    expect(worker.posted.at(-1)).toEqual({ type: "start", levelId: 1, stepIndex: 0, alreadyDone: 4 });
    expect(client.state).toBe("listening");
  });

  test("start during starting applies the latest args once listening", async () => {
    const { client, worker, recorder } = setup();
    const first = client.start(1, 0, 0);
    expect(client.starting).toBe(true);
    const second = client.start(2, 1, 5); // the step changed while getUserMedia was pending
    await Promise.all([first, second]);
    worker.emit({ type: "ready" });

    expect(recorder.start).toHaveBeenCalledTimes(1);
    expect(worker.posted.filter((m) => m.type === "start")).toEqual([
      { type: "start", levelId: 2, stepIndex: 1, alreadyDone: 5 },
    ]);
    expect(client.state).toBe("listening");

    // Model already loaded: the latest args go out as soon as the mic is on.
    client.pause();
    const third = client.start(1, 0, 0);
    const fourth = client.start(3, 1, 2);
    await Promise.all([third, fourth]);
    expect(worker.posted.filter((m) => m.type === "start").slice(1)).toEqual([
      { type: "start", levelId: 3, stepIndex: 1, alreadyDone: 2 },
    ]);
    expect(client.state).toBe("listening");
  });

  test("support no-simd → state 'unsupported', worker tidak dibuat", async () => {
    const { client, workerFactory, recorder } = setup(async () => ({ ok: false, reason: "no-simd" }));

    await client.start(1);

    expect(client.state).toBe("unsupported");
    expect(workerFactory).not.toHaveBeenCalled();
    expect(recorder.start).not.toHaveBeenCalled();
  });

  test("unsupported menyimpan alasannya (insecure); start berikutnya yang didukung menghapusnya", async () => {
    let result: Awaited<ReturnType<typeof checkSupport>> = { ok: false, reason: "insecure" };
    const { client } = setup(async () => result);
    expect(client.unsupportedReason).toBeNull();

    await client.start(1);
    expect(client.state).toBe("unsupported");
    expect(client.unsupportedReason).toBe("insecure");

    result = { ok: true };
    await client.start(1);
    expect(client.unsupportedReason).toBeNull();
  });

  test("progress → 'downloading', ready → 'listening'", async () => {
    const { client, worker, states } = setup();
    await client.start(5, 0, 2);
    expect(worker.posted[0]).toEqual({ type: "init", modelUrl: expect.any(String), ortBase: "/ort/" });

    worker.emit({ type: "progress", loaded: 10, total: 100 });
    expect(client.state).toBe("downloading");
    worker.emit({ type: "progress", loaded: 100, total: 100 });
    expect(client.state).toBe("loading-model");
    worker.emit({ type: "ready" });

    expect(client.state).toBe("listening");
    expect(worker.posted).toContainEqual({ type: "start", levelId: 5, stepIndex: 0, alreadyDone: 2 });
    expect(states).toEqual(expect.arrayContaining(["downloading", "loading-model", "listening"]));
  });

  test("audio hanya diteruskan saat listening, sebagai transferable", async () => {
    const { client, worker, recorder } = setup();
    await client.start(1);
    recorder.onPcm!(new Float32Array(10), 48000); // model not ready yet: dropped
    expect(worker.types()).not.toContain("audio");

    worker.emit({ type: "ready" });
    const pcm = new Float32Array(10);
    recorder.onPcm!(pcm, 48000);

    const i = worker.posted.findIndex((m) => m.type === "audio");
    expect(worker.posted[i]).toEqual({ type: "audio", pcm, sampleRate: 48000 });
    expect(worker.transfers[i]).toEqual([pcm.buffer]);
  });

  test("event hit diteruskan ke subscriber", async () => {
    const { client, worker } = setup();
    const events: FromWorker[] = [];
    client.subscribe((_s, e) => e && events.push(e));
    await client.start(1);
    worker.emit({ type: "ready" });
    worker.emit({ type: "hit", stepId: "lv1-tasbih", count: 3 });

    expect(events).toContainEqual({ type: "hit", stepId: "lv1-tasbih", count: 3 });
  });

  test("pause → mic mati, worker pause, state 'paused'; stop → 'idle'", async () => {
    const { client, worker, recorder } = setup();
    await client.start(1);
    worker.emit({ type: "ready" });

    client.pause();
    expect(client.state).toBe("paused");
    expect(recorder.stop).toHaveBeenCalledTimes(1);
    expect(worker.types()).toContain("pause");

    client.stop();
    expect(client.state).toBe("idle");
    expect(worker.types()).toContain("stop");
  });

  test("tab disembunyikan → state 'paused' dan worker pause", async () => {
    const { client, worker, recorder } = setup();
    await client.start(1);
    worker.emit({ type: "ready" });

    recorder.onEnd!("hidden");

    expect(client.state).toBe("paused");
    expect(worker.types()).toContain("pause");
  });

  test("mulai lagi setelah jeda: worker dipakai ulang, tidak init ulang", async () => {
    const { client, worker, workerFactory } = setup();
    await client.start(1);
    worker.emit({ type: "ready" });
    client.pause();

    await client.start(1, 0, 7);

    expect(workerFactory).toHaveBeenCalledTimes(1);
    expect(worker.types().filter((t) => t === "init")).toHaveLength(1);
    expect(worker.posted.at(-1)).toEqual({ type: "start", levelId: 1, stepIndex: 0, alreadyDone: 7 });
    expect(client.state).toBe("listening");
  });

  test("ganti step saat listening → hanya kirim start baru", async () => {
    const { client, worker, recorder } = setup();
    await client.start(3);
    worker.emit({ type: "ready" });

    await client.start(3, 1);

    expect(recorder.start).toHaveBeenCalledTimes(1);
    expect(worker.posted.at(-1)).toEqual({ type: "start", levelId: 3, stepIndex: 1, alreadyDone: 0 });
  });

  test("error dari worker → state 'error' dan mic dimatikan", async () => {
    const { client, worker, recorder } = setup();
    await client.start(1);
    worker.emit({ type: "error", code: "model-download" });

    expect(client.state).toBe("error");
    expect(recorder.stop).toHaveBeenCalled();
  });

  test("stop() saat cek dukungan berjalan → mic tidak dinyalakan", async () => {
    let resolve!: (v: { ok: true }) => void;
    const { client, recorder } = setup(() => new Promise((r) => (resolve = r)));

    const started = client.start(1);
    client.stop();
    resolve({ ok: true });
    await started;

    expect(recorder.start).not.toHaveBeenCalled();
    expect(client.state).toBe("idle");
  });

  test("dispose() menghentikan worker", async () => {
    const { client, worker } = setup();
    await client.start(1);
    client.dispose();
    expect(worker.terminate).toHaveBeenCalled();
  });

  test("dua start() tumpang tindih (klik ganda) → recorder hanya dinyalakan sekali dan tetap hidup", async () => {
    const { client, worker, recorder } = setup();
    const first = client.start(1);
    expect(client.starting).toBe(true);
    const second = client.start(1);
    await Promise.all([first, second]);

    expect(recorder.start).toHaveBeenCalledTimes(1);
    expect(recorder.stop).not.toHaveBeenCalled();
    expect(client.starting).toBe(false);
    worker.emit({ type: "ready" });
    expect(client.state).toBe("listening");
  });

  test("start lama yang basi tidak mematikan mic milik start baru", async () => {
    const worker = new FakeWorker();
    const resolvers: (() => void)[] = [];
    const recorder = new FakeRecorder();
    recorder.start.mockImplementation(async (onPcm) => {
      await new Promise<void>((r) => resolvers.push(r)); // getUserMedia pending
      recorder.onPcm = onPcm;
    });
    const client = createRecognizerClient({ workerFactory: () => worker as unknown as Worker, recorder, support: supported });

    const first = client.start(1);
    await vi.waitFor(() => expect(resolvers).toHaveLength(1));
    client.stop(); // Stop while #1 waits for the mic
    const stopsAfterCancel = recorder.stop.mock.calls.length;
    const second = client.start(1);
    await vi.waitFor(() => expect(resolvers).toHaveLength(2));
    resolvers[1](); // #2 gets the mic first
    await second;
    resolvers[0](); // then the stale #1 resolves
    await first;

    expect(recorder.stop.mock.calls.length).toBe(stopsAfterCancel);
    worker.emit({ type: "ready" });
    expect(client.state).toBe("listening");
    client.pause();
    expect(recorder.stop.mock.calls.length).toBe(stopsAfterCancel + 1); // micOn still owned by #2
  });

  test("start lama yang basi lalu gagal tidak menghapus status mic milik start baru", async () => {
    const worker = new FakeWorker();
    const settle: { ok: () => void; fail: (e: unknown) => void }[] = [];
    const recorder = new FakeRecorder();
    recorder.start.mockImplementation(
      () => new Promise<void>((ok, fail) => settle.push({ ok, fail })),
    );
    const client = createRecognizerClient({ workerFactory: () => worker as unknown as Worker, recorder, support: supported });

    const first = client.start(1);
    await vi.waitFor(() => expect(settle).toHaveLength(1));
    client.stop();
    const second = client.start(1);
    await vi.waitFor(() => expect(settle).toHaveLength(2));
    settle[1].ok();
    await second;
    settle[0].fail(new DOMException("aborted", "AbortError"));
    await first;

    expect(client.state).toBe("loading-model");
    const before = recorder.stop.mock.calls.length;
    client.stop();
    expect(recorder.stop.mock.calls.length).toBe(before + 1); // mic really switched off
  });

  test("worker onerror → worker dihentikan, start berikutnya membuat worker baru dan init ulang", async () => {
    const workers: FakeWorker[] = [];
    const recorder = new FakeRecorder();
    const workerFactory = vi.fn(() => {
      const w = new FakeWorker();
      workers.push(w);
      return w as unknown as Worker;
    });
    const client = createRecognizerClient({ workerFactory, recorder, support: supported });

    await client.start(1);
    workers[0].onerror?.({} as ErrorEvent);
    expect(client.state).toBe("error");
    expect(workers[0].terminate).toHaveBeenCalled();

    await client.start(1);
    expect(workerFactory).toHaveBeenCalledTimes(2);
    expect(workers[1].types()).toEqual(["init"]);
  });
});
