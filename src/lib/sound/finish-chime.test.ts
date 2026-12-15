import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CHIME_MAX_GAIN,
  playFinishChime,
  prepareFinishChime,
  readSoundEnabled,
  releaseFinishChime,
  setSoundEnabled,
  SOUND_STORAGE_KEY,
  type ChimeContext,
} from "./finish-chime";

// --- A fake AudioContext that records what is scheduled on it. ---

type ParamCall = { method: string; value: number; time: number };

function fakeParam(calls: ParamCall[]) {
  const record = (method: string) => (value: number, time: number) => {
    calls.push({ method, value, time });
  };
  return {
    value: 0,
    setValueAtTime: vi.fn(record("setValueAtTime")),
    linearRampToValueAtTime: vi.fn(record("linearRampToValueAtTime")),
    exponentialRampToValueAtTime: vi.fn(record("exponentialRampToValueAtTime")),
  };
}

function fakeContext(state: AudioContextState = "running") {
  const oscillators: { type: string; frequency: ParamCall[]; start: number[]; stop: number[]; connectedTo: unknown[] }[] = [];
  const gains: { gain: ParamCall[]; connectedTo: unknown[] }[] = [];
  const destination = { kind: "destination" };
  const ctx = {
    state,
    currentTime: 10,
    destination,
    resume: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
    createOscillator: vi.fn(() => {
      const rec = { type: "sine", frequency: [] as ParamCall[], start: [] as number[], stop: [] as number[], connectedTo: [] as unknown[] };
      oscillators.push(rec);
      const node = {
        set type(t: string) {
          rec.type = t;
        },
        get type() {
          return rec.type;
        },
        frequency: fakeParam(rec.frequency),
        connect: vi.fn((to: unknown) => {
          rec.connectedTo.push(to);
          return to;
        }),
        start: vi.fn((t: number) => rec.start.push(t)),
        stop: vi.fn((t: number) => rec.stop.push(t)),
      };
      return node;
    }),
    createGain: vi.fn(() => {
      const rec = { gain: [] as ParamCall[], connectedTo: [] as unknown[] };
      gains.push(rec);
      return {
        gain: fakeParam(rec.gain),
        connect: vi.fn((to: unknown) => {
          rec.connectedTo.push(to);
          return to;
        }),
      };
    }),
  };
  return { ctx: ctx as unknown as ChimeContext, raw: ctx, oscillators, gains, destination };
}

// Unit tests run in node: give them a small localStorage.
function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => void map.delete(k),
    setItem: (k, v) => void map.set(k, String(v)),
  };
}

beforeEach(() => {
  vi.stubGlobal("localStorage", memoryStorage());
  setSoundEnabled(true); // a working write clears any in-memory choice left by an earlier test
  localStorage.clear();
});

afterEach(() => {
  releaseFinishChime();
  vi.unstubAllGlobals();
});

describe("finish chime", () => {
  it("does nothing when disabled", () => {
    localStorage.setItem(SOUND_STORAGE_KEY, "off");
    const factory = vi.fn(() => fakeContext().ctx);
    prepareFinishChime(factory);
    expect(playFinishChime(factory)).toBe(false);
    expect(factory).not.toHaveBeenCalled();
  });

  it("schedules two notes with gain ≤ 0.15 on a fake AudioContext", () => {
    const fake = fakeContext();
    expect(playFinishChime(() => fake.ctx)).toBe(true);

    expect(fake.oscillators).toHaveLength(2);
    expect(CHIME_MAX_GAIN).toBeLessThanOrEqual(0.15);
    for (const g of fake.gains) {
      expect(g.gain.length).toBeGreaterThan(0);
      for (const call of g.gain) expect(call.value).toBeLessThanOrEqual(0.15);
      expect(g.connectedTo).toEqual([fake.destination]);
    }
    // Two different, soft (sine) notes; the second starts after the first.
    const [first, second] = fake.oscillators;
    expect(first.type).toBe("sine");
    expect(second.type).toBe("sine");
    expect(first.frequency[0].value).not.toBe(second.frequency[0].value);
    expect(second.start[0]).toBeGreaterThan(first.start[0]);
    // About 600 ms in all, from the context's clock.
    const begin = Math.min(...fake.oscillators.map((o) => o.start[0]));
    const end = Math.max(...fake.oscillators.map((o) => o.stop[0]));
    expect(begin).toBeGreaterThanOrEqual(10);
    expect(end - begin).toBeGreaterThan(0.5);
    expect(end - begin).toBeLessThan(0.7);
  });

  it("reuses the context made during the gesture and wakes it when suspended", () => {
    const fake = fakeContext("suspended");
    const factory = vi.fn(() => fake.ctx);
    prepareFinishChime(factory);
    expect(factory).toHaveBeenCalledTimes(1);
    expect(fake.raw.resume).toHaveBeenCalled();
    playFinishChime(factory);
    expect(factory).toHaveBeenCalledTimes(1);
    expect(fake.oscillators).toHaveLength(2);
    releaseFinishChime();
    expect(fake.raw.close).toHaveBeenCalled();
  });

  it("never throws when Web Audio is missing or fails", () => {
    expect(playFinishChime(() => null)).toBe(false);
    releaseFinishChime();
    expect(
      playFinishChime(() => {
        throw new Error("no audio");
      }),
    ).toBe(false);
  });

  it("default is on; stored off is respected", () => {
    expect(readSoundEnabled()).toBe(true);
    localStorage.setItem(SOUND_STORAGE_KEY, "off");
    expect(readSoundEnabled()).toBe(false);
    localStorage.setItem(SOUND_STORAGE_KEY, "something else");
    expect(readSoundEnabled()).toBe(true);
    setSoundEnabled(false);
    expect(localStorage.getItem(SOUND_STORAGE_KEY)).toBe("off");
    expect(readSoundEnabled()).toBe(false);
    setSoundEnabled(true);
    expect(localStorage.getItem(SOUND_STORAGE_KEY)).toBe("on");
    expect(readSoundEnabled()).toBe(true);
  });

  it("keeps the choice when only writing fails (the switch does not snap back)", () => {
    const stored = memoryStorage();
    stored.setItem(SOUND_STORAGE_KEY, "on");
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => stored.getItem(k),
      setItem: () => {
        throw new Error("quota");
      },
    });
    setSoundEnabled(false);
    expect(readSoundEnabled()).toBe(false);
    setSoundEnabled(true);
    expect(readSoundEnabled()).toBe(true);
  });

  it("keeps the choice in memory when storage refuses", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    });
    expect(readSoundEnabled()).toBe(true);
    setSoundEnabled(false);
    expect(readSoundEnabled()).toBe(false);
    setSoundEnabled(true);
  });
});
