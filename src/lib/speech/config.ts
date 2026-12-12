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
  /** Default forced-cut length; long steps get more (maxUtteranceMsForStep). */
  maxUtteranceMs: 8000,
  /**
   * Generous time per phoneme character at tartil pace (mad letters are written 2-4 times, so one character is about
   * one haraka). Sets the per-step utterance limit: Lv8's 131 phonemes -> 19.65 s instead of 8 s.
   */
  msPerPhoneme: 150,
  /** Unmatched utterances at most this far apart (trimmed edge to edge) may be joined into one reading. */
  maxJoinGapMs: 1500,
  /** Unmatched utterances kept for joining (each join attempt is one more encode). */
  maxPendingUtterances: 4,
  /**
   * Utterances waiting behind the one being encoded. When the device is slower than the reader the oldest waiting
   * one is dropped, so counting does not fall further and further behind.
   */
  maxQueuedUtterances: 3,
  /**
   * An utterance counts when (forced - free) / tokens >= this. Highest score of silence (-12.23) or white noise
   * (-5.19, 4 s at amplitude 0.5) over every level phrase, + 1.0, rounded up. TODO setel di Task 5
   */
  scoreThreshold: -4.0,
  maxRepeatsPerUtterance: 3,
} as const;
