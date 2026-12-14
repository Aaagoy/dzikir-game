import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Snap = { exists(): boolean; data(): Record<string, unknown> | undefined; metadata: { fromCache: boolean } };

const fake = vi.hoisted(() => ({
  auth: { uid: "guest-1" as string | null, isGuest: true, ready: true, getIdToken: async () => "t" },
  onNext: null as ((snap: unknown) => void) | null,
  onError: null as ((err: unknown) => void) | null,
  unsubscribe: () => {},
  options: undefined as unknown,
}));

vi.mock("./auth-provider", () => ({ useAuth: () => fake.auth }));
vi.mock("./client", () => ({ getFirebase: () => ({ app: {}, auth: {}, db: {}, emulators: false }) }));
vi.mock("./firestore", () => ({ getDb: () => ({}) }));
vi.mock("firebase/firestore", () => ({
  doc: (_db: unknown, ...path: string[]) => ({ path: path.join("/") }),
  onSnapshot: (_ref: unknown, ...rest: unknown[]) => {
    const [options, next, error] = (typeof rest[0] === "function" ? [undefined, ...rest] : rest) as [
      unknown,
      (snap: unknown) => void,
      (err: unknown) => void,
    ];
    fake.options = options;
    fake.onNext = next;
    fake.onError = error;
    return fake.unsubscribe;
  },
}));

import { usePlayer } from "./use-player";

/** A snapshot that differs from the last one only in metadata: delivered only to listeners that asked for it. */
function deliverMetadataOnly(next: Snap) {
  if ((fake.options as { includeMetadataChanges?: boolean } | undefined)?.includeMetadataChanges) fake.onNext?.(next);
}

const snap = (data: Record<string, unknown> | undefined, fromCache: boolean): Snap => ({
  exists: () => data !== undefined,
  data: () => data,
  metadata: { fromCache },
});

beforeEach(() => {
  fake.auth = { uid: "guest-1", isGuest: true, ready: true, getIdToken: async () => "t" };
  fake.onNext = null;
  fake.onError = null;
});

afterEach(cleanup);

describe("usePlayer", () => {
  it("resolves when the server confirms a doc the cache already knew was missing (a metadata-only change)", () => {
    // Another listener (another page) already saw the doc missing, so the cache answers first with fromCache: true.
    // The server's confirmation then changes metadata only, and Firestore delivers that only with
    // includeMetadataChanges: the fake below drops it otherwise, as the SDK does.
    const { result } = renderHook(() => usePlayer());
    act(() => fake.onNext?.(snap(undefined, true)));
    expect(result.current.loading).toBe(true);

    act(() => deliverMetadataOnly(snap(undefined, false)));
    expect(result.current.loading).toBe(false);
    expect(result.current.player).toMatchObject({ completedIds: [], totalReadings: 0 });
  });

  it("stays loading on a cache-only 'no document' snapshot, then shows a new player once the server says so", () => {
    const { result } = renderHook(() => usePlayer());
    expect(result.current).toMatchObject({ player: null, loading: true, error: false });

    act(() => fake.onNext?.(snap(undefined, true)));
    expect(result.current).toMatchObject({ player: null, loading: true, error: false });

    act(() => fake.onNext?.(snap(undefined, false)));
    expect(result.current.loading).toBe(false);
    expect(result.current.player).toMatchObject({ completedIds: [], totalReadings: 0 });
  });

  it("uses a cached document that exists", () => {
    const { result } = renderHook(() => usePlayer());
    act(() => fake.onNext?.(snap({ levels: { "1": {} }, totalReadings: 33 }, true)));
    expect(result.current.loading).toBe(false);
    expect(result.current.player).toMatchObject({ completedIds: [1], totalReadings: 33 });
  });

  it("reports an error instead of a brand-new player when the listener fails", () => {
    const { result } = renderHook(() => usePlayer());
    act(() => fake.onError?.(new Error("unavailable")));
    expect(result.current).toMatchObject({ player: null, loading: false, error: true });
  });

  it("is not an error while auth is not ready", () => {
    fake.auth = { ...fake.auth, uid: null, ready: false };
    const { result } = renderHook(() => usePlayer());
    expect(result.current).toMatchObject({ player: null, loading: true, error: false });
  });
});
