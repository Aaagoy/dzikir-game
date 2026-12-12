import { afterEach, describe, expect, test, vi } from "vitest";

const simd = vi.fn(async () => true);
vi.mock("wasm-feature-detect", () => ({ simd: () => simd() }));

const { checkSupport } = await import("./support");

const mic = { mediaDevices: { getUserMedia: () => undefined } };

afterEach(() => {
  vi.unstubAllGlobals();
  simd.mockResolvedValue(true);
});

describe("checkSupport", () => {
  test("semua tersedia → ok", async () => {
    vi.stubGlobal("AudioWorkletNode", class {});
    vi.stubGlobal("navigator", mic);
    expect(await checkSupport()).toEqual({ ok: true });
  });

  test("bukan konteks aman (http di IP LAN) → insecure, dicek paling awal", async () => {
    simd.mockResolvedValue(false);
    vi.stubGlobal("isSecureContext", false);
    vi.stubGlobal("AudioWorkletNode", undefined);
    vi.stubGlobal("navigator", {});
    expect(await checkSupport()).toEqual({ ok: false, reason: "insecure" });
  });

  test("konteks aman → lanjut ke cek lain", async () => {
    vi.stubGlobal("isSecureContext", true);
    vi.stubGlobal("AudioWorkletNode", class {});
    vi.stubGlobal("navigator", mic);
    expect(await checkSupport()).toEqual({ ok: true });
  });

  test("tanpa SIMD → no-simd", async () => {
    simd.mockResolvedValue(false);
    vi.stubGlobal("AudioWorkletNode", class {});
    vi.stubGlobal("navigator", mic);
    expect(await checkSupport()).toEqual({ ok: false, reason: "no-simd" });
  });

  test("tanpa AudioWorkletNode → no-worklet", async () => {
    vi.stubGlobal("AudioWorkletNode", undefined);
    vi.stubGlobal("navigator", mic);
    expect(await checkSupport()).toEqual({ ok: false, reason: "no-worklet" });
  });

  test("tanpa getUserMedia → no-mic", async () => {
    vi.stubGlobal("AudioWorkletNode", class {});
    vi.stubGlobal("navigator", {});
    expect(await checkSupport()).toEqual({ ok: false, reason: "no-mic" });
  });
});
