import { readFileSync } from "node:fs";
import wavefile from "wavefile";
import { Resampler } from "../../src/lib/speech/resample";

const { WaveFile } = wavefile;

/** Sample rates accepted as-is (16 kHz) or resampled with the browser's Resampler (44.1/48 kHz, like AudioContext). */
const ACCEPTED_RATES = [16000, 44100, 48000];

/**
 * Reads a mono WAV into 16 kHz Float32 samples in -1..1. 44.1/48 kHz files go through the same `Resampler` the
 * worker uses on mic audio, so the eval measures the shipped path. Rejects other rates and stereo with a hint.
 */
export function readWav16kMono(path: string): Float32Array {
  const wav = new WaveFile(readFileSync(path));
  const { sampleRate, numChannels } = wav.fmt as { sampleRate: number; numChannels: number }; // copy: toBitDepth rewrites fmt
  const hint = `konversi: ffmpeg -i in.ext -ac 1 -ar 16000 out.wav`;
  if (!ACCEPTED_RATES.includes(sampleRate)) {
    throw new Error(`${path}: sample rate harus 16000, 44100, atau 48000 Hz, ditemukan ${sampleRate} Hz (${hint})`);
  }
  if (numChannels !== 1) {
    throw new Error(`${path}: harus mono, ditemukan ${numChannels} channel (${hint})`);
  }
  wav.toBitDepth("32f");
  const samples = wav.getSamples(false, Float32Array) as unknown as Float32Array;
  const pcm = Float32Array.from(samples, (v) => Math.max(-1, Math.min(1, v)));
  return sampleRate === 16000 ? pcm : new Resampler(sampleRate, 16000).process(pcm);
}
