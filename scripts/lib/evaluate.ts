import type { LevelStep } from "../../src/content/types";
import { Counter, maxUtteranceMsForStep } from "../../src/lib/speech/counter";
import type { PhonemeScorer } from "../../src/lib/speech/scorer";
import { Segmenter, type RecognizerConfig, type Utterance } from "../../src/lib/speech/segmenter";

const CHUNK_MS = 100;

/**
 * Streams one clip through Segmenter (100 ms chunks, per-step utterance limit) -> Counter, the same path as the
 * worker, and returns how many readings were counted.
 */
export async function evaluateClip(
  pcm: Float32Array,
  step: LevelStep,
  scorer: PhonemeScorer,
  cfg: RecognizerConfig,
): Promise<number> {
  const segmenter = new Segmenter(cfg);
  segmenter.setMaxUtteranceMs(maxUtteranceMsForStep(step, cfg));
  const counter = new Counter(scorer, cfg);
  counter.setStep(step);
  let hits = 0;
  const feed = async (utterances: Utterance[]) => {
    for (const u of utterances) {
      for (const ev of await counter.onUtterance(u)) {
        if (ev.type === "hit") hits = ev.count;
        else if (ev.type === "segment") hits = ev.segmentIndex + 1;
      }
    }
  };
  const chunk = Math.round((cfg.sampleRate * CHUNK_MS) / 1000);
  for (let pos = 0; pos < pcm.length; pos += chunk) {
    await feed(segmenter.push(pcm.subarray(pos, pos + chunk)));
  }
  const tail = segmenter.flush();
  if (tail) await feed([tail]);
  return hits;
}

export type ClipScore = { hits: number; recognized: number; overcount: number };

export function scoreClip(hits: number, label: number): ClipScore {
  return {
    hits,
    recognized: label > 0 ? Math.min(hits, label) / label : 0,
    overcount: Math.max(0, hits - label) / Math.max(label, 1),
  };
}

export type LevelSummary = {
  clips: number;
  recognized: number;
  overcount: number;
  negativeClips: number;
  negativeHits: number;
};

/** Averages labelled clips; `count: 0` clips are only reported as a total hit count. */
export function summarizeLevel(clips: { label: number; hits: number }[]): LevelSummary {
  const labelled = clips.filter((c) => c.label > 0).map((c) => scoreClip(c.hits, c.label));
  const negatives = clips.filter((c) => c.label === 0);
  const avg = (f: (s: ClipScore) => number) =>
    labelled.length ? labelled.reduce((a, s) => a + f(s), 0) / labelled.length : 0;
  return {
    clips: labelled.length,
    recognized: avg((s) => s.recognized),
    overcount: avg((s) => s.overcount),
    negativeClips: negatives.length,
    negativeHits: negatives.reduce((a, c) => a + c.hits, 0),
  };
}
