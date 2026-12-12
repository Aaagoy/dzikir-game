import type { LevelStep } from "../../content/types";
import type { RecognizerConfig, Utterance } from "./segmenter";
import type { Encoded, PhonemeScorer } from "./scorer";

export type CounterEvent =
  | { type: "hit"; stepId: string; count: number } // count = total readings of this step so far
  | { type: "segment"; stepId: string; segmentIndex: number }
  | { type: "step-done"; stepId: string };

/** Segments that may be matched by one utterance (segments[i] or segments[i] + segments[i + 1]). */
const MAX_SEGMENTS_PER_UTTERANCE = 2;

const phonemeCount = (p: string) => [...p].length;

/**
 * Forced-cut length for a step: the config default, or longer when one reading (a repeat phrase, or the longest
 * segment) has more phonemes than fit, at `msPerPhoneme` each. Also the cap on joined audio.
 */
export function maxUtteranceMsForStep(step: LevelStep, cfg: RecognizerConfig): number {
  const units = step.segments ? step.segments.map((s) => phonemeCount(s.phonemes)) : [phonemeCount(step.phonemes ?? "")];
  return Math.max(cfg.maxUtteranceMs, Math.max(...units) * cfg.msPerPhoneme);
}

function concat(parts: Utterance[]): Float32Array {
  const out = new Float32Array(parts.reduce((n, p) => n + p.pcm.length, 0));
  let pos = 0;
  for (const p of parts) {
    out.set(p.pcm, pos);
    pos += p.pcm.length;
  }
  return out;
}

/**
 * Counts readings of one step from utterances (ARCHITECTURE §7.2).
 *
 * Each utterance is scored on its own first. When it does not match, it is joined with the trailing unmatched
 * utterances (a reader pausing at a comma, or a forced cut) and scored again, longest join first. Only utterances
 * that are close together (gap <= maxJoinGapMs) and whose joined length fits the step limit are joined. Any match
 * drops every pending utterance, so audio is never counted twice. Pending audio lives only in memory and is dropped
 * on setStep and clearAudio.
 *
 * Calls are processed one at a time in arrival order. A call queued before setStep/clearAudio is skipped without
 * encoding. Backpressure for slow devices: at most `maxQueuedUtterances` wait behind the one being processed (the
 * oldest waiting one is dropped, resolving to []), and joins are tried only when nothing waits, so a backlog costs one
 * encode per utterance. A dropped utterance also breaks the join chain: audio on either side of it is never joined.
 */
type Job = {
  u: Utterance;
  generation: number;
  /** An utterance just before this one was dropped: pending audio is not contiguous with it. */
  breakBefore: boolean;
  resolve: (events: CounterEvent[]) => void;
  reject: (err: unknown) => void;
};

export class Counter {
  private step: LevelStep | null = null;
  private done = 0;
  private generation = 0;
  private pending: Utterance[] = [];
  private capMs: number;
  private waiting: Job[] = [];
  private draining = false;

  constructor(
    private readonly scorer: PhonemeScorer,
    private readonly cfg: RecognizerConfig,
  ) {
    this.capMs = cfg.maxUtteranceMs;
  }

  /** `alreadyDone` = readings (or segments) already counted, to resume a step. */
  setStep(step: LevelStep, alreadyDone = 0): void {
    this.step = step;
    this.done = alreadyDone;
    this.capMs = maxUtteranceMsForStep(step, this.cfg);
    this.clearAudio();
  }

  /** Drops pending audio (privacy) and cancels utterances still waiting to be processed. */
  clearAudio(): void {
    this.generation++;
    this.pending = [];
    for (const job of this.waiting.splice(0)) job.resolve([]);
  }

  onUtterance(u: Utterance): Promise<CounterEvent[]> {
    return new Promise((resolve, reject) => {
      this.waiting.push({ u, generation: this.generation, breakBefore: false, resolve, reject });
      if (this.waiting.length > this.cfg.maxQueuedUtterances) {
        this.waiting.shift()!.resolve([]);
        if (this.waiting[0]) this.waiting[0].breakBefore = true;
      }
      if (!this.draining) void this.drain();
    });
  }

  private async drain(): Promise<void> {
    this.draining = true;
    while (this.waiting.length > 0) {
      const job = this.waiting.shift()!;
      await Promise.resolve(); // a setStep/clearAudio in the same task still cancels it before any encode
      try {
        job.resolve(await this.process(job));
      } catch (err) {
        job.reject(err);
      }
    }
    this.draining = false;
  }

  private async process({ u, generation, breakBefore }: Job): Promise<CounterEvent[]> {
    const step = this.step;
    if (!step || generation !== this.generation) return [];
    const total = step.segments ? step.segments.length : step.repeat;
    if (this.done >= total) return [];

    if (breakBefore) this.pending = [];
    // With a backlog, score each utterance alone and keep it (and the pending ones) for a join once it drains.
    const tryJoins = this.waiting.length === 0;
    const chain = tryJoins ? this.joinable(u) : [];
    const candidates = [[u], ...chain.map((_, i) => [...chain.slice(i), u])]; // alone, then longest join first
    let k = 0;
    for (const parts of candidates) {
      // setStep/clearAudio ran: skip the encode, not just its result
      if (generation !== this.generation) return [];
      const enc = await this.scorer.encode(parts.length === 1 ? u.pcm : concat(parts));
      if (generation !== this.generation) return [];
      k = this.match(step, enc, total);
      if (k > 0) break;
    }

    if (k === 0) {
      this.pending = [...(tryJoins ? chain : this.pending), u].slice(-this.cfg.maxPendingUtterances);
      return [];
    }
    this.pending = [];
    const events: CounterEvent[] = [];
    if (step.segments) {
      for (let i = 0; i < k; i++) events.push({ type: "segment", stepId: step.id, segmentIndex: this.done + i });
      this.done += k;
    } else {
      this.done += k;
      events.push({ type: "hit", stepId: step.id, count: this.done });
    }
    if (this.done >= total) events.push({ type: "step-done", stepId: step.id });
    return events;
  }

  /** Trailing pending utterances that may be joined before `u`, oldest first. */
  private joinable(u: Utterance): Utterance[] {
    const chain: Utterance[] = [];
    let next = u;
    let samples = u.pcm.length;
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const p = this.pending[i];
      if (next.startMs - p.endMs > this.cfg.maxJoinGapMs) break;
      samples += p.pcm.length;
      if ((samples * 1000) / this.cfg.sampleRate > this.capMs) break;
      chain.unshift(p);
      next = p;
    }
    return chain;
  }

  /** How many readings (or segments) `enc` holds: the k with the best score at or above the threshold, else 0. */
  private match(step: LevelStep, enc: Encoded, total: number): number {
    const targets: string[] = [];
    if (step.segments) {
      const maxK = Math.min(MAX_SEGMENTS_PER_UTTERANCE, total - this.done);
      for (let k = 1; k <= maxK; k++) {
        targets.push(step.segments.slice(this.done, this.done + k).map((s) => s.phonemes).join(""));
      }
    } else {
      if (!step.phonemes) throw new Error(`step ${step.id} has neither phonemes nor segments`);
      const maxK = Math.min(this.cfg.maxRepeatsPerUtterance, total - this.done);
      for (let k = 1; k <= maxK; k++) targets.push(step.phonemes.repeat(k));
    }
    let bestK = 0;
    let best = -Infinity;
    targets.forEach((t, i) => {
      const s = this.scorer.score(enc, t);
      if (s >= this.cfg.scoreThreshold && s > best) {
        best = s;
        bestK = i + 1;
      }
    });
    return bestK;
  }
}
