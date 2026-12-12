/** Cache Storage bucket for the model. Bump the suffix (and the model file name) when the model changes. */
export const MODEL_CACHE_NAME = "tilawa-model-v1";

/**
 * True when the model at `url` is already in Cache Storage, so the page can skip the download prompt. False when
 * Cache Storage is missing (non-secure context) or cannot be opened. Reads only this device's cache.
 */
export async function isModelCached(
  url: string,
  cacheStorage: CacheStorage | undefined = typeof caches === "undefined" ? undefined : caches,
): Promise<boolean> {
  if (!cacheStorage) return false;
  try {
    const cache = await cacheStorage.open(MODEL_CACHE_NAME);
    return (await cache.match(url)) !== undefined;
  } catch {
    return false;
  }
}

/**
 * Returns the model bytes from Cache Storage, or downloads them with progress and caches them.
 * The download is streamed into memory and cached only when it is complete: `loaded === content-length`, or, without
 * a usable content-length, the stream ended cleanly. A truncated or failed stream rejects and is never cached.
 * This is the only network request the recognizer makes.
 */
export async function getModel(opts: {
  url: string;
  cacheStorage: CacheStorage;
  fetchFn: typeof fetch;
  onProgress?: (loaded: number, total: number) => void;
}): Promise<Uint8Array> {
  const { url, cacheStorage, fetchFn, onProgress } = opts;
  const cache = await cacheStorage.open(MODEL_CACHE_NAME);

  const cached = await cache.match(url);
  if (cached) {
    const bytes = new Uint8Array(await cached.arrayBuffer());
    onProgress?.(bytes.length, bytes.length);
    return bytes;
  }

  const res = await fetchFn(url);
  if (!res.ok || !res.body) throw new Error(`model download failed: HTTP ${res.status}`);

  // With a content-encoding the header counts compressed bytes, so it cannot be compared with what we read.
  const encoding = res.headers.get("content-encoding");
  const declared = Number(res.headers.get("content-length"));
  const total = (!encoding || encoding === "identity") && declared > 0 ? declared : 0;

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read(); // rejects when the stream errors
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    onProgress?.(loaded, total);
  }
  if (total > 0 && loaded !== total) throw new Error(`model download truncated: ${loaded} of ${total} bytes`);

  const bytes = new Uint8Array(loaded);
  let pos = 0;
  for (const c of chunks) {
    bytes.set(c, pos);
    pos += c.length;
  }
  chunks.length = 0; // let the chunks be collected before the cache copy is made

  try {
    // Response copies the bytes, so `bytes` can be returned as-is.
    await cache.put(
      url,
      new Response(bytes, {
        headers: { "content-type": "application/octet-stream", "content-length": String(loaded) },
      }),
    );
  } catch {
    // Quota or private mode: still usable for this session, just downloaded again next time.
    return bytes;
  }
  try {
    // Only one model is kept: drop older entries (e.g. a previous model URL) so they do not hold ~66 MB of quota.
    for (const req of await cache.keys()) {
      if (new URL(url, req.url).href !== req.url) await cache.delete(req);
    }
  } catch {
    // Cleanup is best effort.
  }
  return bytes;
}
