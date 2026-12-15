/**
 * Shrinks a chosen photo in the browser before it is sent (ARCHITECTURE §6.4): centre crop to a square, draw it on a
 * 256 x 256 canvas, and encode WebP, lowering the quality until it fits the server's 80 KB cap. A browser whose canvas
 * cannot encode WebP (Safari gives PNG back) gets JPEG instead, which the server also accepts.
 */

/** Largest encoded photo, in bytes: the same cap the server checks after decoding the data URL. */
export const AVATAR_MAX_BYTES = 80 * 1024;
/** Width and height of the stored photo, in px. */
export const AVATAR_SIZE = 256;

const ACCEPTED_INPUT = new Set(["image/jpeg", "image/png", "image/webp"]);
/** Qualities tried in order: 0.85 down to 0.35 in steps of 0.1 (written out, so no float drift). */
const QUALITIES = [0.85, 0.75, 0.65, 0.55, 0.45, 0.35];
const OUTPUT_TYPES = ["image/webp", "image/jpeg"] as const;
type OutputType = (typeof OUTPUT_TYPES)[number];

const MSG = {
  type: "Foto harus berformat JPG, PNG, atau WebP.",
  unreadable: "Foto ini tidak bisa dibaca. Coba foto lain.",
  tooBig: "Foto ini masih terlalu besar setelah dikecilkan. Coba foto lain.",
} as const;

export type DecodedImage = { width: number; height: number; source: CanvasImageSource; close?(): void };
/** The square of the source image that is drawn, in source pixels. */
export type Crop = { sx: number; sy: number; side: number };

export type CompressDeps = {
  decode(file: Blob): Promise<DecodedImage>;
  /** Draws `crop` of the image on a 256 x 256 canvas and encodes it; null when the browser gives nothing. */
  encode(image: DecodedImage, crop: Crop, type: OutputType, quality: number): Promise<Blob | null>;
  toDataUrl(blob: Blob): Promise<string>;
};

export type CompressResult = { ok: true; dataUrl: string } | { ok: false; message: string };

function centreCrop(width: number, height: number): Crop {
  const side = Math.min(width, height);
  return { sx: Math.floor((width - side) / 2), sy: Math.floor((height - side) / 2), side };
}

/** Short side a big photo is shrunk to while decoding: twice the output, so the final downscale stays smooth. */
const DECODE_SHORT_SIDE = AVATAR_SIZE * 2;

/**
 * `createImageBitmap` options: always apply the EXIF orientation, and for a photo whose short side is above 512 px
 * shrink it while decoding, so a 48 MP photo never sits in memory at full size. Only `resizeWidth` is given: the browser
 * derives the height from the real (oriented) image, so the aspect ratio can never be distorted, even if `size` (read
 * from an <img>) disagrees with the bitmap about the orientation. In that case the short side is still at least
 * 384 px, more than the 256 px output.
 */
export function decodeOptions(size: { width: number; height: number } | null): ImageBitmapOptions {
  const options: ImageBitmapOptions = { imageOrientation: "from-image" };
  if (!size || !(size.width > 0) || !(size.height > 0)) return options;
  const scale = DECODE_SHORT_SIDE / Math.min(size.width, size.height);
  if (scale >= 1) return options;
  return { ...options, resizeWidth: Math.round(size.width * scale), resizeQuality: "high" };
}

/** The photo's displayed size from an <img> (it reads the header; the pixels are decoded only when drawn). */
function readSize(file: Blob): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    const done = (size: { width: number; height: number } | null) => {
      URL.revokeObjectURL(url);
      resolve(size);
    };
    img.onload = () => done({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => done(null);
    img.src = url;
  });
}

const browserDeps: CompressDeps = {
  async decode(file) {
    const options = decodeOptions(await readSize(file));
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file, options);
    } catch (err) {
      // A browser that rejects these options (rather than ignoring them) still gets a plain decode; a file it cannot
      // read fails again here and is reported as unreadable.
      if (!(err instanceof TypeError)) throw err;
      bitmap = await createImageBitmap(file);
    }
    return { width: bitmap.width, height: bitmap.height, source: bitmap, close: () => bitmap.close() };
  },
  encode(image, crop, type, quality) {
    const canvas = document.createElement("canvas");
    canvas.width = AVATAR_SIZE;
    canvas.height = AVATAR_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return Promise.resolve(null);
    if (type === "image/jpeg") {
      // JPEG has no transparency: paint a white backdrop so a transparent PNG does not turn black. This is image data,
      // not UI colour, so it does not come from the theme tokens.
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image.source, crop.sx, crop.sy, crop.side, crop.side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
    return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
  },
  toDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => (typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("No data URL")));
      reader.onerror = () => reject(reader.error ?? new Error("Read failed"));
      reader.readAsDataURL(blob);
    });
  },
};

/**
 * Compresses `file` (JPG, PNG, or WebP) to a 256 x 256 WebP (or JPEG) data URL of at most 80 KB. Never throws: a file
 * of another type, one the browser cannot read, or one still too big at quality 0.35 gives `ok: false` and a message.
 */
export async function compressAvatar(file: Blob, deps: CompressDeps = browserDeps): Promise<CompressResult> {
  if (!ACCEPTED_INPUT.has(file.type)) return { ok: false, message: MSG.type };

  let image: DecodedImage;
  try {
    image = await deps.decode(file);
  } catch {
    return { ok: false, message: MSG.unreadable };
  }

  try {
    const crop = centreCrop(image.width, image.height);
    if (crop.side <= 0) return { ok: false, message: MSG.unreadable };

    let typeIndex = 0;
    for (let q = 0; q < QUALITIES.length; q++) {
      const type = OUTPUT_TYPES[typeIndex];
      const blob = await deps.encode(image, crop, type, QUALITIES[q]);
      if (!blob) return { ok: false, message: MSG.unreadable };
      if (blob.type !== type) {
        // This browser cannot encode `type` (canvas falls back to PNG): start over with the next format.
        if (typeIndex + 1 >= OUTPUT_TYPES.length) return { ok: false, message: MSG.unreadable };
        typeIndex += 1;
        q = -1;
        continue;
      }
      if (blob.size <= AVATAR_MAX_BYTES) {
        const dataUrl = await deps.toDataUrl(blob);
        return dataUrl.startsWith(`data:${type};base64,`) ? { ok: true, dataUrl } : { ok: false, message: MSG.unreadable };
      }
    }
    return { ok: false, message: MSG.tooBig };
  } catch {
    return { ok: false, message: MSG.unreadable };
  } finally {
    image.close?.();
  }
}
