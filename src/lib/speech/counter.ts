import type { LevelStep } from "../../content/types";
import type { RecognizerConfig } from "./segmenter";
import type { PhonemeScorer } from "./scorer";

export type CounterEvent =
  | { type: "hit"; stepId: string; count: number } // count = total readings of this step so far
  | { type: "segment"; stepId: string; segmentIndex: number }
  | { type: "step-done"; stepId: string };

export class Counter {
  private step: LevelStep | null = null;
  private done = 0;
  private generation = 0;

  constructor(
    private readonly scorer: PhonemeScorer,
    private readonly cfg: RecognizerConfig,
  ) {}

  /** `alreadyDone` = readings (or segments) already counted, to resume a step. */
  setStep(step: LevelStep, alreadyDone = 0): void {
    this.step = step;
    this.done = alreadyDone;
    this.generation++;
  }

  async onUtterance(pcm16k: Float32Array): Promise<CounterEvent[]> {
    const step = this.step;
    if (!step) return [];
    const total = step.segments ? step.segments.length : step.repeat;
    if (this.done >= total) return [];

    const generation = this.generation;
    const enc = await this.scorer.encode(pcm16k);
    // setStep ran, or an overlapping call finished the step, while encoding
    if (this.generation !== generation || this.done >= total) return [];
    const events: CounterEvent[] = [];

    if (step.segments) {
      const index = this.done;
      if (this.scorer.score(enc, step.segments[index].phonemes) < this.cfg.scoreThreshold) return [];
      this.done++;
      events.push({ type: "segment", stepId: step.id, segmentIndex: index });
    } else {
      if (!step.phonemes) throw new Error(`step ${step.id} has neither phonemes nor segments`);
      const maxK = Math.min(this.cfg.maxRepeatsPerUtterance, total - this.done);
      let bestK = 0;
      let best = -Infinity;
      for (let k = 1; k <= maxK; k++) {
        const s = this.scorer.score(enc, (step.phonemes + " ").repeat(k).trim());
        if (s >= this.cfg.scoreThreshold && s > best) {
          best = s;
          bestK = k;
        }
      }
      if (bestK === 0) return [];
      this.done += bestK;
      events.push({ type: "hit", stepId: step.id, count: this.done });
    }

    if (this.done >= total) events.push({ type: "step-done", stepId: step.id });
    return events;
  }
}
