import { readFileSync } from "node:fs";
import wavefile from "wavefile";

const { WaveFile } = wavefile;

/** Reads a 16 kHz mono WAV into Float32 samples in -1..1. Rejects anything else with a conversion hint. */
export function readWav16kMono(path: string): Float32Array {
  const wav = new WaveFile(readFileSync(path));
  const fmt = wav.fmt as { sampleRate: number; numChannels: number };
  const hint = `konversi: ffmpeg -i in.ext -ac 1 -ar 16000 out.wav`;
  if (fmt.sampleRate !== 16000) {
    throw new Error(`${path}: sample rate harus 16000 Hz, ditemukan ${fmt.sampleRate} Hz (${hint})`);
  }
  if (fmt.numChannels !== 1) {
    throw new Error(`${path}: harus mono, ditemukan ${fmt.numChannels} channel (${hint})`);
  }
  wav.toBitDepth("32f");
  const samples = wav.getSamples(false, Float32Array) as unknown as Float32Array;
  return Float32Array.from(samples, (v) => Math.max(-1, Math.min(1, v)));
}
