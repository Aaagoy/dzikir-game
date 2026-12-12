import { simd } from "wasm-feature-detect";

export type SupportResult = { ok: true } | { ok: false; reason: "no-simd" | "no-worklet" | "no-mic" };

/** Browser features the recognizer needs (ARCHITECTURE §7.4). Call before downloading the model. */
export async function checkSupport(): Promise<SupportResult> {
  let hasSimd = false;
  try {
    hasSimd = await simd();
  } catch {
    hasSimd = false;
  }
  if (!hasSimd) return { ok: false, reason: "no-simd" };
  if (typeof AudioWorkletNode === "undefined") return { ok: false, reason: "no-worklet" };
  if (typeof navigator === "undefined" || typeof navigator.mediaDevices?.getUserMedia !== "function") {
    return { ok: false, reason: "no-mic" };
  }
  return { ok: true };
}
