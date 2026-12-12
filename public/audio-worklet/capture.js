// AudioWorkletProcessor "capture": collects mono input into ~100 ms Float32 frames and posts each frame to the main
// thread (transferred, not copied). Audio never leaves the device: the main thread forwards it only to the
// recognizer worker. `sampleRate` is a global of AudioWorkletGlobalScope.
class CaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.size = Math.round(sampleRate / 10);
    this.buf = new Float32Array(this.size);
    this.pos = 0;
  }

  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (channel) {
      let i = 0;
      while (i < channel.length) {
        const n = Math.min(channel.length - i, this.size - this.pos);
        this.buf.set(channel.subarray(i, i + n), this.pos);
        this.pos += n;
        i += n;
        if (this.pos === this.size) {
          this.port.postMessage(this.buf, [this.buf.buffer]);
          this.buf = new Float32Array(this.size);
          this.pos = 0;
        }
      }
    }
    return true;
  }
}

registerProcessor("capture", CaptureProcessor);
