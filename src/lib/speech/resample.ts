/** Low-pass cutoff as a fraction of the lower of the two rates: 0.45 x 16 kHz = 7.2 kHz, below the 8 kHz Nyquist. */
const CUTOFF_RATIO = 0.45;
/**
 * Kernel half-length in seconds: 32 taps per side at 48 kHz (64 taps), 30 at 44.1 kHz. Fixed in time, so the
 * transition band (Blackman: about 5.5 / kernel length = 4.1 kHz wide around the cutoff) is the same at any rate.
 */
const KERNEL_HALF_S = 32 / 48000;
const MIN_HALF_TAPS = 8;

function gcd(a: number, b: number): number {
  while (b) [a, b] = [b, a % b];
  return a;
}

/**
 * Streaming resampler for mono PCM (AudioContext 44.1/48 kHz -> 16 kHz): a windowed-sinc (Blackman) FIR low-pass
 * evaluated at each output instant, so frequencies above ~7.2 kHz are removed before they can fold back below the
 * output Nyquist. Works for any integer rates, up or down.
 *
 * Output n sits at input position n * fromRate / toRate, delayed by half a kernel (0.67 ms) so it only needs input
 * up to that position: the output count then follows the rate ratio exactly. Samples before the stream start are
 * taken as the first sample (edge extension), so a DC signal stays DC. Positions use integer arithmetic and the
 * history needed by the next output is kept between calls, so chunked input gives exactly the same output as one big
 * chunk.
 */
export class Resampler {
  private readonly up: number; // output samples per `down` input samples (reduced ratio)
  private readonly down: number;
  private readonly half: number; // taps per side
  private readonly cutoff: number; // cycles per input sample
  private readonly kernels: (Float32Array | undefined)[]; // one per phase, built lazily

  private pending = new Float32Array(0); // input samples still needed
  private pendingStart = 0; // absolute input index of pending[0]
  private outIndex = 0; // absolute index of the next output sample
  private first: number | null = null; // value used for indices < 0

  constructor(
    readonly fromRate: number,
    readonly toRate: number,
  ) {
    if (!(fromRate > 0) || !(toRate > 0) || !Number.isInteger(fromRate) || !Number.isInteger(toRate)) {
      throw new Error(`invalid sample rates ${fromRate} -> ${toRate}`);
    }
    const g = gcd(fromRate, toRate);
    this.up = toRate / g;
    this.down = fromRate / g;
    this.half = Math.max(MIN_HALF_TAPS, Math.ceil(fromRate * KERNEL_HALF_S));
    this.cutoff = (CUTOFF_RATIO * Math.min(fromRate, toRate)) / fromRate;
    this.kernels = new Array(this.up);
  }

  process(input: Float32Array): Float32Array {
    if (this.fromRate === this.toRate) return input;
    if (input.length === 0) return new Float32Array(0);
    if (this.first === null) this.first = input[0];
    const first = this.first;

    const buf = new Float32Array(this.pending.length + input.length);
    buf.set(this.pending, 0);
    buf.set(input, this.pending.length);
    const end = this.pendingStart + buf.length; // absolute index one past the last sample
    const taps = 2 * this.half;

    // outputs n with floor(n * down / up) < end, i.e. n < ceil(end * up / down)
    const count = Math.max(0, Math.ceil((end * this.up) / this.down) - this.outIndex);
    const out = new Float32Array(count);
    for (let o = 0; o < count; o++) {
      const pos = this.outIndex * this.down;
      const i = Math.floor(pos / this.up); // last input sample this output needs
      const h = this.kernel(pos - i * this.up);
      const base = i - taps + 1;
      let acc = 0;
      if (base >= this.pendingStart) {
        const off = base - this.pendingStart;
        for (let j = 0; j < taps; j++) acc += buf[off + j] * h[j];
      } else {
        for (let j = 0; j < taps; j++) {
          const k = base + j;
          acc += (k < 0 ? first : buf[k - this.pendingStart]) * h[j];
        }
      }
      out[o] = acc;
      this.outIndex++;
    }

    const next = Math.floor((this.outIndex * this.down) / this.up);
    const keepFrom = Math.min(Math.max(next - taps + 1, this.pendingStart), end);
    this.pending = buf.slice(keepFrom - this.pendingStart);
    this.pendingStart = keepFrom;
    return out;
  }

  reset(): void {
    this.pending = new Float32Array(0);
    this.pendingStart = 0;
    this.outIndex = 0;
    this.first = null;
  }

  /**
   * Taps for one phase. Tap j multiplies input sample (i - 2*half + 1 + j); its distance from the (delayed) output
   * instant is d = j - half + 1 - phase/up, in (-half, half]. Normalized to sum 1 (unity DC gain).
   */
  private kernel(phase: number): Float32Array {
    const cached = this.kernels[phase];
    if (cached) return cached;
    const taps = 2 * this.half;
    const frac = phase / this.up;
    const h = new Float32Array(taps);
    let sum = 0;
    for (let j = 0; j < taps; j++) {
      const d = j - this.half + 1 - frac;
      const x = 2 * this.cutoff * d;
      const sinc = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
      const t = d / this.half;
      const window = Math.abs(t) >= 1 ? 0 : 0.42 + 0.5 * Math.cos(Math.PI * t) + 0.08 * Math.cos(2 * Math.PI * t);
      h[j] = sinc * window;
      sum += h[j];
    }
    for (let j = 0; j < taps; j++) h[j] /= sum;
    this.kernels[phase] = h;
    return h;
  }
}
