// Phoneme scorer for one utterance: fbank -> streaming Zipformer2-CTC (Tilawa a0w model) -> per-frame log-probs,
// then score = (forcedLogLik - freeLogLik) / tokenCount. Built on @tilawa/core 0.4.0, the release that matches the
// zipformer_a0w_ep1_a05 model (251 classes, blank = 250). No network, no telemetry: 0.4.0 has no telemetry code.
// `ort` is injected so this file runs with onnxruntime-node (tests, eval) and onnxruntime-web (worker).
// Keep it free of Node-only imports.
import {
  BLANK_ID,
  DEFAULT_ZIPFORMER_IO,
  encodePhonemes,
  forcedLogLik,
  FramePosteriors,
  freeLogLik,
  KaldiFbank,
  TOKENS,
  VOCAB_SIZE,
  ZipformerRunner,
} from "@tilawa/core";

export const PHONEME_BLANK_ID = BLANK_ID;
export const PHONEME_VOCAB_SIZE = VOCAB_SIZE;

/** Per-frame CTC log-probabilities (40 ms frames) of one utterance. */
export type Encoded = {
  readonly frames: number;
  readonly posteriors: FramePosteriors;
};

export interface PhonemeScorer {
  encode(pcm16k: Float32Array): Promise<Encoded>;
  /** (forcedLogLik - freeLogLik) / tokenCount; <= 0, near 0 when the phonemes fit as well as anything. */
  score(encoded: Encoded, phonemes: string): number;
  /** Every character of `phonemes` is in the model's phoneme alphabet (so it tokenizes). */
  isValidPhonemes(phonemes: string): boolean;
}

/**
 * Zero samples appended after the utterance so the streaming encoder (61-frame window, 48-frame hop) emits every
 * frame of real audio. 0.8 s > one 61-frame window. The @tilawa/core session uses the same trick with 2 s.
 */
const TAIL_SAMPLES = 12_800;

// Single characters are tokens 0..41, so any string over them tokenizes.
const ALPHABET = new Set(TOKENS.filter((t) => [...t].length === 1));

export function isValidPhonemes(phonemes: string): boolean {
  if (phonemes.length === 0) return false;
  for (const ch of phonemes) if (!ALPHABET.has(ch)) return false;
  return true;
}

/** Greedy longest-match tokenization into model token ids; null when a character is outside the alphabet. */
export function phonemeIds(phonemes: string): number[] | null {
  if (!isValidPhonemes(phonemes)) return null;
  return encodePhonemes(phonemes);
}

/** Wraps row-major [frames, PHONEME_VOCAB_SIZE] log-probs. */
export function encodedFromLogProbs(logProbs: Float32Array, frames: number): Encoded {
  const posteriors = new FramePosteriors(VOCAB_SIZE, Math.max(frames, 1));
  if (frames > 0) posteriors.push(logProbs, frames, 0);
  return { frames, posteriors };
}

export function scoreEncoded(encoded: Encoded, phonemes: string): number {
  const ids = phonemeIds(phonemes);
  if (!ids || ids.length === 0) throw new Error(`invalid phonemes: ${JSON.stringify(phonemes)}`);
  const { frames, posteriors } = encoded;
  if (frames === 0) return -Infinity;
  const forced = forcedLogLik(posteriors, ids, 0, frames);
  if (forced === -Infinity) return -Infinity;
  return (forced - freeLogLik(posteriors, 0, frames)) / ids.length;
}

export async function createScorer(ort: unknown, model: Uint8Array): Promise<PhonemeScorer> {
  // The encoder-frame output is only for Tilawa's slip head; skip copying it.
  const io = { ...DEFAULT_ZIPFORMER_IO, encoderFrames: undefined };
  const runner = await ZipformerRunner.create(ort, model, io);
  // The runner keeps streaming state, so encodes run one at a time.
  let queue: Promise<unknown> = Promise.resolve();

  async function encodeNow(pcm16k: Float32Array): Promise<Encoded> {
    runner.reset();
    const fbank = new KaldiFbank();
    const feats = fbank.acceptWaveform(pcm16k);
    feats.push(...fbank.acceptWaveform(new Float32Array(TAIL_SAMPLES)));
    feats.push(...fbank.inputFinished());
    const { logProbs, frames } = await runner.accept(feats);
    return encodedFromLogProbs(logProbs, frames);
  }

  return {
    encode(pcm16k) {
      const run = queue.then(() => encodeNow(pcm16k));
      queue = run.catch(() => undefined);
      return run;
    },
    score: scoreEncoded,
    isValidPhonemes,
  };
}
