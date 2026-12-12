import { describe, expect, test, vi } from "vitest";
import { getModel, isModelCached, MODEL_CACHE_NAME } from "./model-cache";

const URL_ = "/models/test.onnx";

const ORIGIN = "http://localhost:3000/";
const abs = (key: string | { url: string }) => new URL(typeof key === "string" ? key : key.url, ORIGIN).href;

/** Keys are stored as absolute URLs, like the real Cache API (keys() returns Requests with absolute URLs). */
function fakeCaches() {
  const stores = new Map<string, Map<string, Response>>();
  const storage = {
    async open(name: string) {
      const store = stores.get(name) ?? new Map<string, Response>();
      stores.set(name, store);
      return {
        async match(key: string) {
          return store.get(abs(key))?.clone();
        },
        async put(key: string, res: Response) {
          store.set(abs(key), res);
        },
        async keys() {
          return [...store.keys()].map((url) => ({ url }));
        },
        async delete(key: string | { url: string }) {
          return store.delete(abs(key));
        },
      };
    },
  } as unknown as CacheStorage;
  return { storage, stores, has: (name: string, key: string) => stores.get(name)?.has(abs(key)) ?? false };
}

type StreamPlan = { chunks: number[][]; contentLength?: number; failAfter?: boolean };

function fakeFetch(plan: StreamPlan) {
  return vi.fn(async () => {
    let i = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(ctrl) {
        if (i < plan.chunks.length) {
          ctrl.enqueue(new Uint8Array(plan.chunks[i++]));
        } else if (plan.failAfter) {
          ctrl.error(new TypeError("network error"));
        } else {
          ctrl.close();
        }
      },
    });
    const headers = new Headers();
    if (plan.contentLength !== undefined) headers.set("content-length", String(plan.contentLength));
    return new Response(body, { status: 200, headers });
  }) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
}

describe("getModel", () => {
  test("unduhan lengkap disimpan ke cache, panggilan kedua tidak fetch lagi", async () => {
    const { storage, has } = fakeCaches();
    const fetchFn = fakeFetch({ chunks: [[1, 2, 3], [4, 5]], contentLength: 5 });

    const first = await getModel({ url: URL_, cacheStorage: storage, fetchFn });
    expect(Array.from(first)).toEqual([1, 2, 3, 4, 5]);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(has(MODEL_CACHE_NAME, URL_)).toBe(true);

    const second = await getModel({ url: URL_, cacheStorage: storage, fetchFn });
    expect(Array.from(second)).toEqual([1, 2, 3, 4, 5]);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  test("onProgress dipanggil naik sampai total", async () => {
    const { storage } = fakeCaches();
    const fetchFn = fakeFetch({ chunks: [[1, 2], [3, 4], [5, 6]], contentLength: 6 });
    const calls: [number, number][] = [];

    await getModel({ url: URL_, cacheStorage: storage, fetchFn, onProgress: (l, t) => calls.push([l, t]) });

    expect(calls.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < calls.length; i++) expect(calls[i][0]).toBeGreaterThanOrEqual(calls[i - 1][0]);
    expect(calls.every(([, t]) => t === 6)).toBe(true);
    expect(calls.at(-1)).toEqual([6, 6]);
  });

  test("stream terputus sebelum content-length → reject dan TIDAK disimpan ke cache", async () => {
    const { storage, has } = fakeCaches();
    const fetchFn = fakeFetch({ chunks: [[1, 2, 3]], contentLength: 10 });

    await expect(getModel({ url: URL_, cacheStorage: storage, fetchFn })).rejects.toThrow();
    expect(has(MODEL_CACHE_NAME, URL_)).toBe(false);
  });

  test("stream error di tengah → reject dan TIDAK disimpan ke cache", async () => {
    const { storage, has } = fakeCaches();
    const fetchFn = fakeFetch({ chunks: [[1, 2, 3]], contentLength: 10, failAfter: true });

    await expect(getModel({ url: URL_, cacheStorage: storage, fetchFn })).rejects.toThrow();
    expect(has(MODEL_CACHE_NAME, URL_)).toBe(false);
  });

  test("tanpa content-length: stream selesai bersih → disimpan", async () => {
    const { storage, has } = fakeCaches();
    const fetchFn = fakeFetch({ chunks: [[7], [8, 9]] });

    const bytes = await getModel({ url: URL_, cacheStorage: storage, fetchFn });
    expect(Array.from(bytes)).toEqual([7, 8, 9]);
    expect(has(MODEL_CACHE_NAME, URL_)).toBe(true);
  });

  test("HTTP bukan 2xx → reject dan tidak disimpan", async () => {
    const { storage, has } = fakeCaches();
    const fetchFn = vi.fn(async () => new Response("nope", { status: 404 })) as unknown as typeof fetch;

    await expect(getModel({ url: URL_, cacheStorage: storage, fetchFn })).rejects.toThrow();
    expect(has(MODEL_CACHE_NAME, URL_)).toBe(false);
  });

  test("salinan di cache tidak ikut berubah kalau hasil yang dikembalikan diubah", async () => {
    const { storage } = fakeCaches();
    const fetchFn = fakeFetch({ chunks: [[1, 2, 3]], contentLength: 3 });

    const bytes = await getModel({ url: URL_, cacheStorage: storage, fetchFn });
    bytes.fill(0);
    const again = await getModel({ url: URL_, cacheStorage: storage, fetchFn });
    expect(Array.from(again)).toEqual([1, 2, 3]);
  });

  test("setelah model baru tersimpan, entri lain di cache tilawa-model-v1 dihapus", async () => {
    const { storage, has } = fakeCaches();
    const cache = await storage.open(MODEL_CACHE_NAME);
    await cache.put("/models/old.onnx", new Response(new Uint8Array([9])));
    const other = await storage.open("lain");
    await other.put("/models/old.onnx", new Response(new Uint8Array([9])));

    await getModel({ url: URL_, cacheStorage: storage, fetchFn: fakeFetch({ chunks: [[1]], contentLength: 1 }) });

    expect(has(MODEL_CACHE_NAME, URL_)).toBe(true);
    expect(has(MODEL_CACHE_NAME, "/models/old.onnx")).toBe(false);
    expect(has("lain", "/models/old.onnx")).toBe(true); // other caches are left alone
  });

  test("model dari cache tidak menghapus apa pun; gagal hapus tidak menggagalkan getModel", async () => {
    const { storage, has } = fakeCaches();
    const cache = await storage.open(MODEL_CACHE_NAME);
    await cache.put(URL_, new Response(new Uint8Array([1, 2])));
    await cache.put("/models/old.onnx", new Response(new Uint8Array([9])));

    await getModel({ url: URL_, cacheStorage: storage, fetchFn: fakeFetch({ chunks: [] }) });
    expect(has(MODEL_CACHE_NAME, "/models/old.onnx")).toBe(true);

    const { storage: broken } = fakeCaches();
    const c = await broken.open(MODEL_CACHE_NAME);
    (c as unknown as { keys: () => Promise<never> }).keys = async () => Promise.reject(new Error("boom"));
    broken.open = async () => c; // every open returns the cache whose keys() fails
    const bytes = await getModel({ url: URL_, cacheStorage: broken, fetchFn: fakeFetch({ chunks: [[5]], contentLength: 1 }) });
    expect(Array.from(bytes)).toEqual([5]);
  });
});

describe("isModelCached", () => {
  test("isModelCached true after getModel, false before", async () => {
    const { storage } = fakeCaches();
    expect(await isModelCached(URL_, storage)).toBe(false);

    await getModel({ url: URL_, cacheStorage: storage, fetchFn: fakeFetch({ chunks: [[1, 2]], contentLength: 2 }) });

    expect(await isModelCached(URL_, storage)).toBe(true);
    expect(await isModelCached("/models/other.onnx", storage)).toBe(false);
  });

  test("tanpa Cache Storage (konteks tidak aman) atau open gagal → false", async () => {
    expect(await isModelCached(URL_, undefined)).toBe(false);
    const broken = { open: async () => Promise.reject(new DOMException("no", "SecurityError")) } as unknown as CacheStorage;
    expect(await isModelCached(URL_, broken)).toBe(false);
  });
});
