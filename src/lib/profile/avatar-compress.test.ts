import { describe, expect, it, vi } from "vitest";
import { AVATAR_MAX_BYTES, AVATAR_SIZE, compressAvatar, decodeOptions, type CompressDeps } from "./avatar-compress";

const KB = 1024;

type Encoded = { type: string; size: number };

/**
 * Fake browser pieces: `decode` gives an image of `width` x `height`, and `encode` answers each (type, quality) with
 * the blob `sizes` picks for it. Every call is recorded.
 */
function fakeDeps(opts: {
  width?: number;
  height?: number;
  sizes: (type: string, quality: number) => Encoded | null;
  decodeFails?: boolean;
}) {
  const close = vi.fn();
  const calls: { type: string; quality: number; crop: { sx: number; sy: number; side: number } }[] = [];
  const deps: CompressDeps = {
    decode: vi.fn(async () => {
      if (opts.decodeFails) throw new Error("bad image");
      return { width: opts.width ?? 800, height: opts.height ?? 600, close, source: {} as CanvasImageSource };
    }),
    encode: vi.fn(async (_image, crop, type, quality) => {
      calls.push({ type, quality, crop });
      const out = opts.sizes(type, quality);
      return out ? new Blob([new Uint8Array(out.size)], { type: out.type }) : null;
    }),
    toDataUrl: vi.fn(async (blob: Blob) => `data:${blob.type};base64,AAAA`),
  };
  return { deps, calls, close };
}

const file = (type: string) => new Blob([new Uint8Array(10)], { type });

describe("compressAvatar", () => {
  it("lowers quality until ≤ 80 KB", async () => {
    // 0.85 → 120 KB, 0.75 → 95 KB, 0.65 → 80 KB exactly: stops there.
    const bySize: Record<string, number> = { "0.85": 120 * KB, "0.75": 95 * KB, "0.65": 80 * KB };
    const { deps, calls, close } = fakeDeps({
      sizes: (type, q) => ({ type, size: bySize[q.toFixed(2)] ?? 10 * KB }),
    });

    const result = await compressAvatar(file("image/png"), deps);

    expect(result).toEqual({ ok: true, dataUrl: "data:image/webp;base64,AAAA" });
    expect(calls.map((c) => [c.type, c.quality])).toEqual([
      ["image/webp", 0.85],
      ["image/webp", 0.75],
      ["image/webp", 0.65],
    ]);
    expect(AVATAR_MAX_BYTES).toBe(80 * KB);
    expect(AVATAR_SIZE).toBe(256);
    // Centre crop of 800 x 600: a 600 x 600 square starting 100 px from the left.
    expect(calls[0].crop).toEqual({ sx: 100, sy: 0, side: 600 });
    expect(close).toHaveBeenCalled();
  });

  it("rejects gif", async () => {
    const { deps } = fakeDeps({ sizes: (type) => ({ type, size: KB }) });
    const result = await compressAvatar(file("image/gif"), deps);
    expect(result).toEqual({ ok: false, message: "Foto harus berformat JPG, PNG, atau WebP." });
    expect(deps.decode).not.toHaveBeenCalled();
  });

  it("fails clearly when still too big at 0.35", async () => {
    const { deps, calls } = fakeDeps({ width: 300, height: 900, sizes: (type) => ({ type, size: 81 * KB }) });
    const result = await compressAvatar(file("image/jpeg"), deps);
    expect(result).toEqual({
      ok: false,
      message: "Foto ini masih terlalu besar setelah dikecilkan. Coba foto lain.",
    });
    expect(calls.map((c) => c.quality)).toEqual([0.85, 0.75, 0.65, 0.55, 0.45, 0.35]);
    expect(calls[0].crop).toEqual({ sx: 0, sy: 300, side: 300 });
  });

  it("falls back to JPEG when the browser cannot make WebP (Safari gives PNG)", async () => {
    const { deps, calls } = fakeDeps({
      sizes: (type, q) => (type === "image/webp" ? { type: "image/png", size: 300 * KB } : { type, size: q > 0.8 ? 90 * KB : 60 * KB }),
    });
    const result = await compressAvatar(file("image/webp"), deps);
    expect(result).toEqual({ ok: true, dataUrl: "data:image/jpeg;base64,AAAA" });
    expect(calls.map((c) => [c.type, c.quality])).toEqual([
      ["image/webp", 0.85],
      ["image/jpeg", 0.85],
      ["image/jpeg", 0.75],
    ]);
  });

  it("an image the browser cannot read, or an encoder that gives nothing, is a clear failure", async () => {
    const unreadable = fakeDeps({ decodeFails: true, sizes: (type) => ({ type, size: KB }) });
    expect(await compressAvatar(file("image/png"), unreadable.deps)).toEqual({
      ok: false,
      message: "Foto ini tidak bisa dibaca. Coba foto lain.",
    });

    const noBlob = fakeDeps({ sizes: () => null });
    expect(await compressAvatar(file("image/png"), noBlob.deps)).toEqual({
      ok: false,
      message: "Foto ini tidak bisa dibaca. Coba foto lain.",
    });
    expect(noBlob.close).toHaveBeenCalled();
  });
});

describe("decodeOptions", () => {
  it("always reads the EXIF orientation", () => {
    expect(decodeOptions(null)).toEqual({ imageOrientation: "from-image" });
    expect(decodeOptions({ width: 400, height: 300 })).toEqual({ imageOrientation: "from-image" });
  });

  it("shrinks a big photo at decode so its short side is 512 px, giving only the width (the browser keeps the aspect)", () => {
    // 48 MP, 8000 x 6000: short side 6000 -> 512, so the width becomes 8000 * 512 / 6000 = 683.
    expect(decodeOptions({ width: 8000, height: 6000 })).toEqual({
      imageOrientation: "from-image",
      resizeWidth: 683,
      resizeQuality: "high",
    });
    // Portrait 3000 x 4000: the width is the short side.
    expect(decodeOptions({ width: 3000, height: 4000 })).toEqual({
      imageOrientation: "from-image",
      resizeWidth: 512,
      resizeQuality: "high",
    });
  });

  it("never upscales and ignores sizes that make no sense", () => {
    expect(decodeOptions({ width: 512, height: 900 })).toEqual({ imageOrientation: "from-image" });
    expect(decodeOptions({ width: 0, height: 900 })).toEqual({ imageOrientation: "from-image" });
    expect(decodeOptions({ width: Number.NaN, height: 900 })).toEqual({ imageOrientation: "from-image" });
  });
});
