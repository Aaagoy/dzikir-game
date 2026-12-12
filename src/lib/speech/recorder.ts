/** Why the recorder stopped on its own: the tab was hidden, or a track ended (permission revoked, device gone). */
export type RecorderEndReason = "hidden" | "track-ended";

export interface Recorder {
  /** Rejects with the getUserMedia error (e.g. a DOMException named NotAllowedError). */
  start(
    onPcm: (pcm: Float32Array, sampleRate: number) => void,
    onEnd?: (reason: RecorderEndReason) => void,
  ): Promise<void>;
  /** Stops every track and closes the AudioContext. Safe to call any time; does not call onEnd. */
  stop(): void;
}

export const CAPTURE_WORKLET_URL = "/audio-worklet/capture.js";

/**
 * Mic capture: getUserMedia -> AudioContext -> AudioWorkletNode("capture"), which posts ~100 ms Float32 frames.
 * Audio stays in memory on this device; frames go only to the onPcm callback (which forwards them to the worker).
 * When the tab is hidden the mic is released (ARCHITECTURE §7.1).
 */
export function createRecorder(deps: { mediaDevices?: MediaDevices; doc?: Document } = {}): Recorder {
  let session = 0; // bumped by every start/stop; stale async work checks it
  let teardown: (() => void) | null = null;

  function stop(): void {
    session++;
    const t = teardown;
    teardown = null;
    t?.();
  }

  async function start(
    onPcm: (pcm: Float32Array, sampleRate: number) => void,
    onEnd?: (reason: RecorderEndReason) => void,
  ): Promise<void> {
    stop();
    const mine = ++session;
    const mediaDevices = deps.mediaDevices ?? navigator.mediaDevices;
    const doc = deps.doc ?? document;

    const stream = await mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
    });
    const tracks = stream.getTracks();
    const stopTracks = () => tracks.forEach((t) => t.stop());
    if (mine !== session) {
      stopTracks();
      return;
    }

    let ctx: AudioContext | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let node: AudioWorkletNode | null = null;
    let live = true;

    const onTrackEnded = () => end("track-ended");
    const onVisibility = () => {
      if (doc.visibilityState === "hidden") end("hidden");
    };

    const release = () => {
      if (!live) return;
      live = false;
      doc.removeEventListener("visibilitychange", onVisibility);
      tracks.forEach((t) => t.removeEventListener("ended", onTrackEnded));
      if (node) {
        node.port.onmessage = null;
        node.port.close();
        node.disconnect();
      }
      source?.disconnect();
      stopTracks();
      if (ctx && ctx.state !== "closed") void ctx.close().catch(() => undefined);
    };

    function end(reason: RecorderEndReason) {
      if (!live || mine !== session) return;
      session++;
      teardown = null;
      release();
      onEnd?.(reason);
    }

    teardown = release;
    tracks.forEach((t) => t.addEventListener("ended", onTrackEnded));
    doc.addEventListener("visibilitychange", onVisibility);

    try {
      ctx = new AudioContext();
      await ctx.audioWorklet.addModule(CAPTURE_WORKLET_URL);
      if (mine !== session) return; // stop() already released everything
      source = ctx.createMediaStreamSource(stream);
      // No outputs: the node is a sink, so nothing is played back and it still gets processed.
      node = new AudioWorkletNode(ctx, "capture", {
        numberOfInputs: 1,
        numberOfOutputs: 0,
        channelCount: 1,
        channelCountMode: "explicit",
      });
      const rate = ctx.sampleRate;
      node.port.onmessage = (e: MessageEvent<Float32Array>) => {
        if (live && mine === session) onPcm(e.data, rate);
      };
      source.connect(node);
      await ctx.resume();
    } catch (err) {
      if (mine === session) stop();
      throw err;
    }
    if (doc.visibilityState === "hidden") end("hidden");
  }

  return { start, stop };
}
