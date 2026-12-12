/**
 * Streaming resampler for mono PCM (AudioContext 44.1/48 kHz -> 16 kHz). Downsampling averages every input sample
 * that falls inside each output sample's window (a box filter, which also damps aliasing); upsampling repeats the
 * nearest sample. Window edges are computed with integer arithmetic, so chunked input gives the same output as one
 * big chunk and lengths never drift.
 */
export class Resampler {
  private pending = new Float32Array(0); // input samples not yet consumed
  private pendingStart = 0; // absolute input index of pending[0]
  private outIndex = 0; // absolute index of the next output sample

  constructor(
    readonly fromRate: number,
    readonly toRate: number,
  ) {
    if (!(fromRate > 0) || !(toRate > 0)) throw new Error(`invalid sample rates ${fromRate} -> ${toRate}`);
  }

  process(input: Float32Array): Float32Array {
    if (this.fromRate === this.toRate) return input;

    const buf = new Float32Array(this.pending.length + input.length);
    buf.set(this.pending, 0);
    buf.set(input, this.pending.length);
    const end = this.pendingStart + buf.length; // absolute index one past the last sample

    const out: number[] = [];
    for (;;) {
      const a = Math.floor((this.outIndex * this.fromRate) / this.toRate);
      const b = Math.max(a + 1, Math.floor(((this.outIndex + 1) * this.fromRate) / this.toRate));
      if (b > end) break;
      let sum = 0;
      for (let i = a; i < b; i++) sum += buf[i - this.pendingStart];
      out.push(sum / (b - a));
      this.outIndex++;
    }

    const keepFrom = Math.floor((this.outIndex * this.fromRate) / this.toRate);
    this.pending = buf.slice(Math.min(keepFrom - this.pendingStart, buf.length));
    this.pendingStart = Math.min(keepFrom, end);
    return Float32Array.from(out);
  }

  reset(): void {
    this.pending = new Float32Array(0);
    this.pendingStart = 0;
    this.outIndex = 0;
  }
}
