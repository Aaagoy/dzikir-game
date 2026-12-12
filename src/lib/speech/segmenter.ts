import type { RECOGNIZER_CONFIG } from "./config";

/** Widened so tests (and the eval script) can pass explicit numeric values. */
export type RecognizerConfig = { -readonly [K in keyof typeof RECOGNIZER_CONFIG]: number };

/** One utterance; times are ms from the stream start (the last reset), so the Counter can tell how far apart two are. */
export type Utterance = { pcm: Float32Array; startMs: number; endMs: number };

/** Silence kept around the speech so the scorer sees clean edges without being diluted by long silence. */
const PAD_MS = 150;

/**
 * Energy VAD. Emits speech-trimmed utterances: from the first to the last frame above `energyThreshold`,
 * plus at most PAD_MS on each side. Forced cuts at `maxUtteranceMs` are emitted as-is.
 */
export class Segmenter {
  private readonly frameLen: number;
  private readonly padFrames: number;
  private readonly minSpeechFrames: number;
  private readonly minSilenceFrames: number;
  private maxFrames: number;

  private rest = new Float32Array(0); // samples not yet forming a whole frame
  private preroll: Float32Array[] = []; // recent non-speech frames before an utterance
  private frames: Float32Array[] = []; // current utterance
  private active = false;
  private speechFrames = 0;
  private lastSpeech = -1; // index in `frames` of the last speech frame
  private silenceRun = 0;
  private frameIndex = 0; // frames seen since the last reset (the stream clock)
  private startFrame = 0; // frameIndex of frames[0]

  constructor(private readonly cfg: RecognizerConfig) {
    this.frameLen = Math.round((cfg.sampleRate * cfg.frameMs) / 1000);
    this.padFrames = Math.floor(PAD_MS / cfg.frameMs);
    this.minSpeechFrames = Math.ceil(cfg.minSpeechMs / cfg.frameMs);
    this.minSilenceFrames = Math.ceil(cfg.minSilenceMs / cfg.frameMs);
    this.maxFrames = Math.floor(cfg.maxUtteranceMs / cfg.frameMs);
  }

  /**
   * Forced-cut length for the next utterances. The worker sets it per step (maxUtteranceMsForStep) so one long
   * reading is not cut in the middle.
   */
  setMaxUtteranceMs(ms: number): void {
    this.maxFrames = Math.max(1, Math.floor(ms / this.cfg.frameMs));
  }

  push(pcm16k: Float32Array): Utterance[] {
    const input = new Float32Array(this.rest.length + pcm16k.length);
    input.set(this.rest, 0);
    input.set(pcm16k, this.rest.length);
    const out: Utterance[] = [];
    let pos = 0;
    for (; pos + this.frameLen <= input.length; pos += this.frameLen) {
      // copy: the caller may reuse its buffer
      const done = this.onFrame(input.slice(pos, pos + this.frameLen));
      if (done) out.push(done);
    }
    this.rest = input.slice(pos);
    return out;
  }

  flush(): Utterance | null {
    const u = this.active ? this.finish(false) : null;
    this.reset();
    return u;
  }

  /** Drops everything collected so far (privacy) and restarts the clock at 0. */
  reset(): void {
    this.rest = new Float32Array(0);
    this.preroll = [];
    this.frameIndex = 0;
    this.clearUtterance();
  }

  private clearUtterance(): void {
    this.frames = [];
    this.active = false;
    this.speechFrames = 0;
    this.lastSpeech = -1;
    this.silenceRun = 0;
  }

  private onFrame(frame: Float32Array): Utterance | null {
    const index = this.frameIndex++;
    let sum = 0;
    for (let i = 0; i < frame.length; i++) sum += frame[i] * frame[i];
    const isSpeech = Math.sqrt(sum / frame.length) > this.cfg.energyThreshold;

    if (!this.active) {
      if (!isSpeech) {
        this.preroll.push(frame);
        if (this.preroll.length > this.padFrames) this.preroll.shift();
        return null;
      }
      this.active = true;
      this.startFrame = index - this.preroll.length;
      this.frames = [...this.preroll, frame];
      this.preroll = [];
      this.speechFrames = 1;
      this.lastSpeech = this.frames.length - 1;
      return null;
    }

    this.frames.push(frame);
    if (isSpeech) {
      this.speechFrames++;
      this.lastSpeech = this.frames.length - 1;
      this.silenceRun = 0;
    } else {
      this.silenceRun++;
      if (this.silenceRun >= this.minSilenceFrames) return this.finish(false);
    }
    if (this.frames.length >= this.maxFrames) return this.finish(true);
    return null;
  }

  /** Ends the current utterance; returns it when it has enough speech. */
  private finish(forced: boolean): Utterance | null {
    const enough = this.speechFrames >= this.minSpeechFrames;
    // trimmed to the last speech frame + pad; a forced cut keeps the piece as-is
    const frames = forced ? this.frames : this.frames.slice(0, this.lastSpeech + 1 + this.padFrames);
    const startMs = this.startFrame * this.cfg.frameMs;
    this.clearUtterance();
    if (!enough) return null;
    const pcm = new Float32Array(frames.length * this.frameLen);
    frames.forEach((f, i) => pcm.set(f, i * this.frameLen));
    return { pcm, startMs, endMs: startMs + frames.length * this.cfg.frameMs };
  }
}
