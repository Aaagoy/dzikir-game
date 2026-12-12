export const MODEL_URL: string =
  process.env.NEXT_PUBLIC_MODEL_URL || "/models/zipformer_a0w_ep1_a05.int8.onnx";

/**
 * Recognizer settings shared by the worker and the eval script. Initial thresholds come from
 * docs/riset/evaluasi-pengenal-suara.md ("Ambang awal"); no owner recordings existed yet.
 */
export const RECOGNIZER_CONFIG = {
  sampleRate: 16000,
  /** VAD frame length. */
  frameMs: 20,
  /** RMS above which a frame counts as speech: digital-silence RMS (0) x 3, floored at 0.005. TODO setel di Task 5 */
  energyThreshold: 0.005,
  minSpeechMs: 300,
  minSilenceMs: 250,
  maxUtteranceMs: 8000,
  /**
   * An utterance counts when (forced - free) / tokens >= this. Highest score of silence (-12.23) or white noise
   * (-5.19, 4 s at amplitude 0.5) over every level phrase, + 1.0, rounded up. TODO setel di Task 5
   */
  scoreThreshold: -4.0,
  maxRepeatsPerUtterance: 3,
} as const;
