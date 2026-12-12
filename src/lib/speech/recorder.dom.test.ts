import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createRecorder } from "./recorder";

class FakeTrack extends EventTarget {
  readyState: "live" | "ended" = "live";
  stop = vi.fn(() => {
    this.readyState = "ended"; // like the real API: stop() does not fire "ended"
  });
}

class FakeStream {
  constructor(public tracks: FakeTrack[]) {}
  getTracks() {
    return this.tracks;
  }
}

class FakeAudioContext {
  static last: FakeAudioContext | null = null;
  sampleRate = 48000;
  state: "running" | "closed" = "running";
  close = vi.fn(async () => {
    this.state = "closed";
  });
  resume = vi.fn(async () => {});
  audioWorklet = { addModule: vi.fn(async () => {}) };
  source = { connect: vi.fn(), disconnect: vi.fn() };
  createMediaStreamSource = vi.fn(() => this.source);
  constructor() {
    FakeAudioContext.last = this;
  }
}

class FakeWorkletNode {
  static last: FakeWorkletNode | null = null;
  port = { onmessage: null as ((e: MessageEvent) => void) | null, close: vi.fn() };
  disconnect = vi.fn();
  constructor(
    public ctx: unknown,
    public name: string,
    public opts: unknown,
  ) {
    FakeWorkletNode.last = this;
  }
}

class FakeDoc extends EventTarget {
  visibilityState: DocumentVisibilityState = "visible";
  hide() {
    this.visibilityState = "hidden";
    this.dispatchEvent(new Event("visibilitychange"));
  }
}

function setup() {
  const tracks = [new FakeTrack(), new FakeTrack()];
  const getUserMedia = vi.fn(async () => new FakeStream(tracks) as unknown as MediaStream);
  const mediaDevices = { getUserMedia } as unknown as MediaDevices;
  const doc = new FakeDoc();
  const recorder = createRecorder({ mediaDevices, doc: doc as unknown as Document });
  return { tracks, getUserMedia, doc, recorder };
}

beforeEach(() => {
  vi.stubGlobal("AudioContext", FakeAudioContext);
  vi.stubGlobal("AudioWorkletNode", FakeWorkletNode);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("recorder", () => {
  test("start meminta mic mono dan meneruskan frame dengan sample rate AudioContext", async () => {
    const { recorder, getUserMedia } = setup();
    const onPcm = vi.fn();
    await recorder.start(onPcm);

    expect(getUserMedia).toHaveBeenCalledWith({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
    });
    expect(FakeAudioContext.last!.audioWorklet.addModule).toHaveBeenCalledWith("/audio-worklet/capture.js");
    // explicit: a stereo mic is down-mixed to 1 channel before the worklet, not passed as 2 channels
    expect(FakeWorkletNode.last!.opts).toMatchObject({ channelCount: 1, channelCountMode: "explicit" });
    const frame = new Float32Array(4800);
    FakeWorkletNode.last!.port.onmessage!({ data: frame } as MessageEvent);
    expect(onPcm).toHaveBeenCalledWith(frame, 48000);
  });

  test("visibilitychange ke hidden → semua track dihentikan", async () => {
    const { recorder, tracks, doc } = setup();
    const onEnd = vi.fn();
    await recorder.start(vi.fn(), onEnd);

    doc.hide();

    for (const t of tracks) expect(t.stop).toHaveBeenCalled();
    expect(FakeAudioContext.last!.close).toHaveBeenCalled();
    expect(onEnd).toHaveBeenCalledWith("hidden");
  });

  test("stop() menghentikan track dan menutup AudioContext", async () => {
    const { recorder, tracks } = setup();
    const onEnd = vi.fn();
    await recorder.start(vi.fn(), onEnd);

    recorder.stop();

    for (const t of tracks) expect(t.stop).toHaveBeenCalled();
    expect(FakeAudioContext.last!.close).toHaveBeenCalled();
    expect(onEnd).not.toHaveBeenCalled();
  });

  test("track berakhir sendiri (izin dicabut) → onEnd('track-ended') dan semuanya dihentikan", async () => {
    const { recorder, tracks } = setup();
    const onEnd = vi.fn();
    await recorder.start(vi.fn(), onEnd);

    tracks[0].readyState = "ended";
    tracks[0].dispatchEvent(new Event("ended"));

    expect(onEnd).toHaveBeenCalledWith("track-ended");
    expect(tracks[1].stop).toHaveBeenCalled();
    expect(FakeAudioContext.last!.close).toHaveBeenCalled();
  });

  test("frame setelah stop() tidak diteruskan dan hidden setelah stop() tidak memicu onEnd", async () => {
    const { recorder, doc } = setup();
    const onPcm = vi.fn();
    const onEnd = vi.fn();
    await recorder.start(onPcm, onEnd);
    const port = FakeWorkletNode.last!.port;

    recorder.stop();
    port.onmessage?.({ data: new Float32Array(10) } as MessageEvent);
    doc.hide();

    expect(onPcm).not.toHaveBeenCalled();
    expect(onEnd).not.toHaveBeenCalled();
  });

  test("stop() saat getUserMedia belum selesai → track langsung dihentikan", async () => {
    const tracks = [new FakeTrack()];
    let resolve!: (s: MediaStream) => void;
    const mediaDevices = {
      getUserMedia: vi.fn(() => new Promise<MediaStream>((r) => (resolve = r))),
    } as unknown as MediaDevices;
    const recorder = createRecorder({ mediaDevices, doc: new FakeDoc() as unknown as Document });

    const started = recorder.start(vi.fn());
    recorder.stop();
    resolve(new FakeStream(tracks) as unknown as MediaStream);
    await started.catch(() => undefined);

    expect(tracks[0].stop).toHaveBeenCalled();
  });

  test("getUserMedia ditolak → error diteruskan apa adanya", async () => {
    const err = new DOMException("denied", "NotAllowedError");
    const mediaDevices = { getUserMedia: vi.fn(async () => Promise.reject(err)) } as unknown as MediaDevices;
    const recorder = createRecorder({ mediaDevices, doc: new FakeDoc() as unknown as Document });

    await expect(recorder.start(vi.fn())).rejects.toBe(err);
  });
});
