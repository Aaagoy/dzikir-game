import { simd } from "wasm-feature-detect";

export type UnsupportedReason = "insecure" | "no-simd" | "no-worklet" | "no-mic";
export type SupportResult = { ok: true } | { ok: false; reason: UnsupportedReason };

/** Browser features the recognizer needs (ARCHITECTURE §7.4). Call before downloading the model. */
export async function checkSupport(): Promise<SupportResult> {
  // getUserMedia and AudioWorklet only exist in a secure context (HTTPS or localhost); http://<LAN IP> is not one.
  if (typeof isSecureContext !== "undefined" && !isSecureContext) return { ok: false, reason: "insecure" };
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
