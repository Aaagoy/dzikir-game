import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Activity, type ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiResult } from "@/lib/api/client";
import type { AuthValue } from "@/lib/firebase/auth-provider";
import { SignInError } from "@/lib/firebase/auth-errors";
import type { PlayerView } from "@/lib/game/player";
import { EMPTY_STREAK } from "@/lib/game/streak";
import type { MicState } from "@/lib/speech/engine-client";
import type { FromWorker } from "@/lib/speech/protocol";

// --- Fakes for everything outside the component: auth, Firestore, API, model cache, recognizer, router. ---

type Listener = (s: MicState, e?: FromWorker) => void;

const fake = vi.hoisted(() => {
  const listeners = new Set<(s: string, e?: unknown) => void>();
  const client = {
    state: "idle" as string,
    starting: false,
    unsupportedReason: null,
    subscribe: (fn: (s: string, e?: unknown) => void) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    start: vi.fn(async () => {}),
    pause: vi.fn(),
    stop: vi.fn(),
    dispose: vi.fn(),
  };
  return {
    client,
    listeners,
    apiPost: vi.fn(),
    clearLeaderboardCache: vi.fn(),
    isModelCached: vi.fn(async () => true),
    push: vi.fn(),
    // Every call to the recognizer and the chime, in order, to check the chime comes after the mic is off.
    order: [] as string[],
    sound: { enabled: true, setEnabled: vi.fn() },
    playFinishChime: vi.fn(() => true),
    prepareFinishChime: vi.fn(),
    releaseFinishChime: vi.fn(),
    auth: { uid: "guest-1", isGuest: true, ready: true, getIdToken: async () => "token-1" } as Record<string, unknown>,
  };
});

vi.mock("@/lib/speech/engine-client", () => ({ createRecognizerClient: () => fake.client }));
vi.mock("@/lib/speech/create-worker", () => ({ createRecognizerWorker: () => ({}) }));
vi.mock("@/lib/speech/recorder", () => ({ createRecorder: () => ({}) }));
vi.mock("@/lib/speech/support", () => ({ checkSupport: async () => ({ ok: true }) }));
vi.mock("@/lib/speech/model-cache", () => ({ isModelCached: fake.isModelCached }));
vi.mock("@/lib/api/client", () => ({ apiPost: fake.apiPost }));
vi.mock("@/lib/firebase/auth-provider", () => ({ useAuth: () => fake.auth }));
vi.mock("@/lib/firebase/use-player", () => ({
  usePlayer: () => ({
    player: {
      completedIds: [],
      streak: EMPTY_STREAK,
      totalReadings: 0,
      isGuest: true,
      nickname: null,
      avatar: null,
      hideFromLeaderboard: false,
      theme: "auto",
      nicknameChangedAt: null,
      avatarChangedAt: null,
    } satisfies PlayerView,
    loading: false,
  }),
}));
vi.mock("@/lib/firebase/leaderboard-cache", () => ({ clearLeaderboardCache: fake.clearLeaderboardCache }));
vi.mock("@/lib/theme/theme-provider", () => ({
  useTheme: () => ({ pref: "auto", resolved: { theme: "fajar", variant: "day" }, setPref: () => {} }),
}));
vi.mock("@/lib/sound/finish-chime", () => ({
  useFinishSound: () => fake.sound,
  playFinishChime: fake.playFinishChime,
  prepareFinishChime: fake.prepareFinishChime,
  releaseFinishChime: fake.releaseFinishChime,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: fake.push }) }));
// No finish delay in tests: the reduced-motion path completes at once.
vi.mock("motion/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("motion/react")>()),
  useReducedMotion: () => true,
}));

import { PlayScreen } from "./play-screen";

beforeAll(() => {
  const proto = HTMLDialogElement.prototype as HTMLDialogElement & Record<string, unknown>;
  if (typeof proto.showModal !== "function") {
    proto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
  }
  if (typeof proto.close !== "function") {
    proto.close = function (this: HTMLDialogElement) {
      this.removeAttribute("open");
    };
  }
});

const RUN_ID = "3f2b8c1e-0000-4000-8000-000000000001";
const RESULT = {
  streak: { current: 1, best: 1, lastActiveDate: "2026-12-13", since: "2026-12-13" },
  totalReadings: 33,
  nextLevelUnlocked: true,
};
const COMPLETE_OK: ApiResult<unknown> = { ok: true, data: RESULT };

const counterText = () => screen.getByTestId("counter-visual").textContent;

/** Sends a recognizer state change and/or worker event to the page, as the real client would. */
function emit(state: MicState, event?: FromWorker) {
  act(() => {
    for (const fn of fake.listeners) (fn as Listener)(state, event);
  });
}

function routeApi(handlers: { start?: ApiResult<unknown>; complete?: ApiResult<unknown>[] }) {
  const completes = [...(handlers.complete ?? [COMPLETE_OK])];
  fake.apiPost.mockImplementation(async (path: string) => {
    if (path === "/api/runs") return handlers.start ?? { ok: true, data: { runId: RUN_ID } };
    return completes.shift() ?? COMPLETE_OK;
  });
}

async function startLevel(levelId: number) {
  const user = userEvent.setup();
  render(<PlayScreen levelId={levelId} />);
  await user.click(screen.getByRole("button", { name: "Mulai" }));
  await waitFor(() => expect(fake.client.start).toHaveBeenCalled());
  emit("listening");
  return user;
}

beforeEach(() => {
  fake.listeners.clear();
  fake.client.start.mockClear();
  fake.client.pause.mockClear();
  fake.client.stop.mockClear();
  fake.client.dispose.mockClear();
  fake.apiPost.mockReset();
  fake.clearLeaderboardCache.mockReset();
  fake.isModelCached.mockReset();
  fake.isModelCached.mockResolvedValue(true);
  fake.push.mockClear();
  fake.order.length = 0;
  fake.client.state = "idle";
  fake.client.starting = false;
  fake.sound = { enabled: true, setEnabled: vi.fn() };
  fake.client.stop.mockImplementation(() => void fake.order.push("stop"));
  fake.playFinishChime.mockReset();
  fake.playFinishChime.mockImplementation(() => {
    fake.order.push(`chime:${fake.client.state}`);
    return true;
  });
  fake.prepareFinishChime.mockClear();
  fake.releaseFinishChime.mockClear();
  fake.auth = {
    uid: "guest-1",
    isGuest: true,
    ready: true,
    providers: [],
    email: null,
    getIdToken: async () => "token-1",
    refresh: async () => {},
    signOutToGuest: async () => {},
  } satisfies AuthValue;
  routeApi({});
});

afterEach(cleanup);

describe("PlayScreen", () => {
  it("starts a run on the server, then the recognizer at step 0", async () => {
    await startLevel(1);
    expect(fake.apiPost).toHaveBeenCalledWith("/api/runs", { levelId: 1 }, "token-1");
    expect(fake.client.start).toHaveBeenCalledWith(1, 0, 0);
  });

  it("starts at once when the model is not cached yet, and asks for patience until the recognizer listens", async () => {
    fake.isModelCached.mockResolvedValue(false);
    const user = userEvent.setup();
    render(<PlayScreen levelId={1} />);
    await user.click(screen.getByRole("button", { name: "Mulai" }));
    await waitFor(() => expect(fake.client.start).toHaveBeenCalledWith(1, 0, 0));
    expect(fake.apiPost).toHaveBeenCalledWith("/api/runs", { levelId: 1 }, "token-1");
    expect(screen.queryByRole("dialog")).toBeNull();

    emit("downloading", { type: "progress", loaded: 40, total: 100 });
    expect(screen.getByText("Mohon bersabar")).toBeTruthy();
    expect(screen.getByText("Memuat pengenal suara…")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/\bMB\b/); // no download size is shown
    emit("loading-model", { type: "progress", loaded: 100, total: 100 });
    expect(screen.getByText("Mohon bersabar")).toBeTruthy();

    emit("listening");
    expect(screen.queryByText("Mohon bersabar")).toBeNull();
  });

  it("does not ask for patience when the model is already in the cache", async () => {
    const user = userEvent.setup();
    render(<PlayScreen levelId={1} />);
    await user.click(screen.getByRole("button", { name: "Mulai" }));
    await waitFor(() => expect(fake.client.start).toHaveBeenCalledWith(1, 0, 0));
    emit("loading-model");
    expect(screen.queryByText("Mohon bersabar")).toBeNull();
  });

  it("counts hits of the current step and vibrates 15 ms for each", async () => {
    const vibrate = vi.fn();
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
    await startLevel(1);
    emit("listening", { type: "hit", stepId: "lv1-tasbih", count: 1 });
    emit("listening", { type: "hit", stepId: "lv1-tasbih", count: 2 });
    expect(counterText()).toContain("2 dari 33 bacaan");
    expect(vibrate).toHaveBeenCalledTimes(2);
    expect(vibrate).toHaveBeenCalledWith(15);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("2");
  });

  it("does not vibrate for a late hit of the previous step that arrives before React re-renders", async () => {
    const vibrate = vi.fn();
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
    await startLevel(3);
    vibrate.mockClear();
    // Both messages in one act: no render or effect runs between them, as when worker messages arrive back to back.
    act(() => {
      for (const fn of fake.listeners) {
        (fn as Listener)("listening", { type: "step-done", stepId: "lv3-takbir" });
        (fn as Listener)("listening", { type: "hit", stepId: "lv3-takbir", count: 33 });
      }
    });
    expect(vibrate).not.toHaveBeenCalled();
    expect(counterText()).toContain("0 dari 1 bacaan");
  });

  it("restarts the recognizer at the next step with 0 done when a step finishes", async () => {
    await startLevel(3);
    emit("listening", { type: "hit", stepId: "lv3-takbir", count: 33 });
    emit("listening", { type: "step-done", stepId: "lv3-takbir" });
    await waitFor(() => expect(fake.client.start).toHaveBeenLastCalledWith(3, 1, 0));
    expect(screen.getByText("Bagian 2 dari 2")).toBeTruthy();
    // Progress covers the whole level: 33 takbir + 0 of the tahlil, out of 34.
    const bar = screen.getByRole("progressbar");
    expect(bar.getAttribute("aria-valuenow")).toBe("33");
    expect(bar.getAttribute("aria-valuemax")).toBe("34");
  });

  it("on the last step: stops the mic, completes the run, then shows the funfact", async () => {
    await startLevel(1);
    emit("listening", { type: "hit", stepId: "lv1-tasbih", count: 33 });
    emit("listening", { type: "step-done", stepId: "lv1-tasbih" });
    await waitFor(() => expect(fake.apiPost).toHaveBeenCalledWith(`/api/runs/${RUN_ID}/complete`, {}, "token-1"));
    expect(fake.client.stop).toHaveBeenCalled();
    expect(await screen.findByRole("heading", { level: 2, name: "Lv 1 · Subhanallah" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Level berikutnya/ })).toBeTruthy();
    expect(screen.queryByText(/Tiga level percobaan/)).toBeNull();
    // The streak and total changed: a kept leaderboard read is dropped, so /leaderboard reads again.
    expect(fake.clearLeaderboardCache).toHaveBeenCalledTimes(1);
    // From now on the home page's "Main sekarang" leads to the map.
    expect(localStorage.getItem("jariyah:played")).toBe("1");
    localStorage.removeItem("jariyah:played");
  });

  it("chime plays after stop, only on done", async () => {
    let answer!: (r: ApiResult<unknown>) => void;
    fake.apiPost.mockImplementation(async (path: string) => {
      if (path === "/api/runs") return { ok: true, data: { runId: RUN_ID } };
      return new Promise<ApiResult<unknown>>((resolve) => (answer = resolve));
    });
    await startLevel(1);
    // Mulai is the gesture: the audio context is made then, so autoplay rules allow the chime later.
    expect(fake.prepareFinishChime).toHaveBeenCalled();
    emit("listening", { type: "hit", stepId: "lv1-tasbih", count: 33 });
    expect(fake.playFinishChime).not.toHaveBeenCalled();
    emit("listening", { type: "step-done", stepId: "lv1-tasbih" });
    await waitFor(() => expect(fake.client.stop).toHaveBeenCalled());
    // Finishing (mic off, result still being saved): no chime yet.
    expect(fake.playFinishChime).not.toHaveBeenCalled();
    await act(async () => answer(COMPLETE_OK));
    await screen.findByRole("heading", { level: 2, name: "Lv 1 · Subhanallah" });
    expect(fake.playFinishChime).toHaveBeenCalledTimes(1);
    expect(fake.order).toEqual(["stop", "chime:idle"]);
  });

  for (const [label, micOn] of [
    ["listening", () => void (fake.client.state = "listening")],
    ["starting", () => void (fake.client.starting = true)],
  ] as const) {
    it(`plays no chime at done while the mic is ${label} again`, async () => {
      let answer!: (r: ApiResult<unknown>) => void;
      fake.apiPost.mockImplementation(async (path: string) => {
        if (path === "/api/runs") return { ok: true, data: { runId: RUN_ID } };
        return new Promise<ApiResult<unknown>>((resolve) => (answer = resolve));
      });
      await startLevel(1);
      emit("listening", { type: "step-done", stepId: "lv1-tasbih" });
      await waitFor(() => expect(fake.client.stop).toHaveBeenCalled());
      micOn(); // the mic came back on between stop() and the server's answer
      await act(async () => answer(COMPLETE_OK));
      await screen.findByRole("heading", { level: 2, name: "Lv 1 · Subhanallah" });
      expect(fake.playFinishChime).not.toHaveBeenCalled();
      expect(fake.order).toEqual(["stop"]);
    });
  }

  it("plays no chime when the result fails, or when the sound is off", async () => {
    routeApi({ complete: [{ ok: false, error: { code: "TOO_FAST", message: "" } }] });
    await startLevel(1);
    emit("listening", { type: "step-done", stepId: "lv1-tasbih" });
    await screen.findByText("Bacaanmu terlalu cepat untuk dihitung. Coba ulangi dengan tenang.");
    expect(fake.playFinishChime).not.toHaveBeenCalled();
    cleanup();

    fake.sound = { enabled: false, setEnabled: vi.fn() };
    routeApi({});
    await startLevel(1);
    expect(fake.prepareFinishChime).toHaveBeenCalledTimes(1); // only from the first render above
    emit("listening", { type: "step-done", stepId: "lv1-tasbih" });
    await screen.findByRole("heading", { level: 2, name: "Lv 1 · Subhanallah" });
    expect(fake.playFinishChime).not.toHaveBeenCalled();
  });

  it("offers the 'Suara finis' switch on the finish screen", async () => {
    const user = await startLevel(1);
    emit("listening", { type: "step-done", stepId: "lv1-tasbih" });
    const toggle = await screen.findByRole("switch", { name: "Suara finis" });
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    await user.click(toggle);
    expect(fake.sound.setEnabled).toHaveBeenCalledWith(false);
  });

  it("goes to the next level from the funfact card", async () => {
    const user = await startLevel(1);
    emit("listening", { type: "step-done", stepId: "lv1-tasbih" });
    await user.click(await screen.findByRole("button", { name: /Level berikutnya/ }));
    expect(fake.push).toHaveBeenCalledWith("/main/2");
  });

  it("follows the Lv 3 funfact with the trial gate for a guest", async () => {
    routeApi({ complete: [{ ok: true, data: { ...RESULT, nextLevelUnlocked: false } }] });
    await startLevel(3);
    emit("listening", { type: "step-done", stepId: "lv3-takbir" });
    await waitFor(() => expect(fake.client.start).toHaveBeenLastCalledWith(3, 1, 0));
    emit("listening", { type: "step-done", stepId: "lv3-tahlil" });
    expect(await screen.findByText("Tiga level percobaan sudah selesai")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Level berikutnya/ })).toBeNull();
  });

  it("offers 'Coba kirim lagi' after a network failure and resends with the same runId", async () => {
    routeApi({ complete: [{ ok: false, error: { code: "NETWORK", message: "" } }, COMPLETE_OK] });
    const user = await startLevel(1);
    emit("listening", { type: "step-done", stepId: "lv1-tasbih" });
    await user.click(await screen.findByRole("button", { name: "Coba kirim lagi" }));
    expect(await screen.findByRole("heading", { level: 2, name: "Lv 1 · Subhanallah" })).toBeTruthy();
    const completes = fake.apiPost.mock.calls.filter(([path]) => path !== "/api/runs");
    expect(completes.map(([path]) => path)).toEqual([`/api/runs/${RUN_ID}/complete`, `/api/runs/${RUN_ID}/complete`]);
    expect(fake.apiPost.mock.calls.filter(([path]) => path === "/api/runs")).toHaveLength(1);
  });

  for (const code of ["INTERNAL", "UNAUTHENTICATED"]) {
    it(`offers 'Coba kirim lagi' after a ${code} complete failure and resends the same runId`, async () => {
      routeApi({ complete: [{ ok: false, error: { code, message: "" } }, COMPLETE_OK] });
      const user = await startLevel(1);
      emit("listening", { type: "step-done", stepId: "lv1-tasbih" });
      const resend = await screen.findByRole("button", { name: "Coba kirim lagi" });
      expect(screen.queryByRole("button", { name: "Ulangi" })).toBeNull();
      await user.click(resend);
      expect(await screen.findByRole("heading", { level: 2, name: "Lv 1 · Subhanallah" })).toBeTruthy();
      const completes = fake.apiPost.mock.calls.filter(([path]) => path !== "/api/runs");
      expect(completes.map(([path]) => path)).toEqual([`/api/runs/${RUN_ID}/complete`, `/api/runs/${RUN_ID}/complete`]);
    });
  }

  it("treats getIdToken throwing during complete as a connection problem and resends", async () => {
    const getIdToken = vi
      .fn<() => Promise<string>>()
      .mockResolvedValueOnce("token-1")
      .mockRejectedValueOnce(new Error("token refresh failed"))
      .mockResolvedValue("token-1");
    fake.auth = { ...fake.auth, getIdToken };
    const user = await startLevel(1);
    emit("listening", { type: "step-done", stepId: "lv1-tasbih" });
    expect(
      await screen.findByText("Hasilmu belum terkirim karena tidak ada koneksi. Periksa internet, lalu kirim lagi."),
    ).toBeTruthy();
    expect(fake.apiPost.mock.calls.filter(([path]) => path !== "/api/runs")).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Coba kirim lagi" }));
    expect(await screen.findByRole("heading", { level: 2, name: "Lv 1 · Subhanallah" })).toBeTruthy();
    expect(fake.apiPost).toHaveBeenCalledWith(`/api/runs/${RUN_ID}/complete`, {}, "token-1");
  });

  it("asks for a reload instead of an endless 'Coba lagi' when the guest sign-in fails again", async () => {
    fake.auth = { ...fake.auth, uid: null, getIdToken: async () => Promise.reject(new SignInError()) };
    const user = userEvent.setup();
    render(<PlayScreen levelId={1} />);
    await user.click(screen.getByRole("button", { name: "Mulai" }));
    expect(
      await screen.findByText("Tidak bisa masuk sebagai tamu. Muat ulang halaman. Kalau masih gagal, periksa koneksi internet."),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Coba lagi" })).toBeNull();
    expect(fake.apiPost).not.toHaveBeenCalled();
  });

  it("explains TOO_FAST and lets the player start over", async () => {
    routeApi({ complete: [{ ok: false, error: { code: "TOO_FAST", message: "" } }] });
    const user = await startLevel(1);
    emit("listening", { type: "step-done", stepId: "lv1-tasbih" });
    expect(await screen.findByText("Bacaanmu terlalu cepat untuk dihitung. Coba ulangi dengan tenang.")).toBeTruthy();
    expect(fake.clearLeaderboardCache).not.toHaveBeenCalled(); // nothing was recorded
    await user.click(screen.getByRole("button", { name: "Ulangi" }));
    expect(screen.getByRole("button", { name: "Mulai" })).toBeTruthy();
    expect(counterText()).toContain("0 dari 33 bacaan");
  });

  it("explains RUN_NOT_FOUND and starts a new run from 'Mulai lagi'", async () => {
    routeApi({ complete: [{ ok: false, error: { code: "RUN_NOT_FOUND", message: "" } }] });
    const user = await startLevel(1);
    emit("listening", { type: "step-done", stepId: "lv1-tasbih" });
    expect(await screen.findByText("Sesi level ini sudah tidak berlaku. Mulai lagi, ya.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Mulai lagi" }));
    await waitFor(() => expect(fake.apiPost.mock.calls.filter(([path]) => path === "/api/runs")).toHaveLength(2));
  });

  it("says what to read and how often before Mulai, and that the voice stays on the device", async () => {
    const user = userEvent.setup();
    render(<PlayScreen levelId={1} />);
    expect(screen.getByText("Tekan Mulai, lalu baca dzikir di atas dengan suara, 33 kali.")).toBeTruthy();
    expect(screen.getByText(/Browser akan meminta izin mikrofon\. Suaramu diolah di perangkat ini/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Mulai" }));
    await waitFor(() => expect(fake.client.start).toHaveBeenCalled());
    expect(screen.queryByText(/Tekan Mulai/)).toBeNull();
    expect(screen.queryByText(/Browser akan meminta izin mikrofon/)).toBeNull();
  });

  it("shows 'Menyiapkan…' on the busy start button until the sign-in is known, and starts nothing", async () => {
    fake.auth = { ...fake.auth, ready: false };
    const user = userEvent.setup();
    render(<PlayScreen levelId={1} />);
    const button = screen.getByRole("button", { name: "Menyiapkan…" });
    expect(button.getAttribute("aria-busy")).toBe("true");
    await user.click(button);
    expect(fake.apiPost).not.toHaveBeenCalled();
  });

  it("does not mention the mic prompt when the site already holds the permission", async () => {
    const query = vi.fn(async () => ({ state: "granted", addEventListener() {}, removeEventListener() {} }));
    Object.defineProperty(navigator, "permissions", { value: { query }, configurable: true });
    try {
      render(<PlayScreen levelId={1} />);
      await waitFor(() => expect(screen.queryByText(/Browser akan meminta izin mikrofon/)).toBeNull());
      expect(query).toHaveBeenCalledWith({ name: "microphone" });
      expect(screen.getByText(/Tekan Mulai/)).toBeTruthy();
    } finally {
      Reflect.deleteProperty(navigator, "permissions");
    }
  });

  it("offers Muat ulang, not Lanjut, when the mic is denied, with the steps one per line", async () => {
    await startLevel(1);
    emit("denied");
    expect(screen.getByText("Mikrofon tidak diizinkan.")).toBeTruthy();
    expect(screen.getByText(/^Di komputer:/)).toBeTruthy();
    expect(screen.getByText(/^Di Android:/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Muat ulang" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Lanjut" })).toBeNull();
  });

  it("pauses the mic and resumes from the count so far", async () => {
    const user = await startLevel(1);
    emit("listening", { type: "hit", stepId: "lv1-tasbih", count: 5 });
    await user.click(screen.getByRole("button", { name: "Jeda" }));
    expect(fake.client.pause).toHaveBeenCalled();
    emit("paused");
    await user.click(screen.getByRole("button", { name: "Lanjut" }));
    await waitFor(() => expect(fake.client.start).toHaveBeenLastCalledWith(1, 0, 5));
  });

  it("shows the trial gate to a guest on Lv 4 without calling the API", () => {
    render(<PlayScreen levelId={4} />);
    expect(screen.getByText("Level ini untuk pemain terdaftar")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Mulai" })).toBeNull();
    expect(fake.apiPost).not.toHaveBeenCalled();
  });

  it("shows the trial gate when the server refuses the start with TRIAL_LIMIT", async () => {
    routeApi({ start: { ok: false, error: { code: "TRIAL_LIMIT", message: "" } } });
    const user = userEvent.setup();
    render(<PlayScreen levelId={2} />);
    await user.click(screen.getByRole("button", { name: "Mulai" }));
    expect(await screen.findByText("Level ini untuk pemain terdaftar")).toBeTruthy();
    expect(fake.client.start).not.toHaveBeenCalled();
  });

  it("disposes the recognizer when the player leaves", async () => {
    await startLevel(1);
    cleanup();
    expect(fake.client.dispose).toHaveBeenCalled();
  });
});

// Next (cacheComponents) hides a page the player left in <Activity mode="hidden"> and shows it again on return:
// state survives and effects re-run. A level must not resume (mic on, old count) or resend its result.
describe("PlayScreen inside a hidden and shown Activity", () => {
  const inActivity = (mode: "visible" | "hidden"): ReactNode => (
    <Activity mode={mode}>
      <PlayScreen levelId={1} />
    </Activity>
  );

  async function playTo10() {
    const user = userEvent.setup();
    const view = render(inActivity("visible"));
    await user.click(screen.getByRole("button", { name: "Mulai" }));
    await waitFor(() => expect(fake.client.start).toHaveBeenCalledWith(1, 0, 0));
    emit("listening");
    emit("listening", { type: "hit", stepId: "lv1-tasbih", count: 10 });
    return view;
  }

  it("starts fresh on return: no mic start without Mulai, count back to 0", async () => {
    const view = await playTo10();
    view.rerender(inActivity("hidden"));
    expect(fake.client.dispose).toHaveBeenCalled();
    fake.client.start.mockClear();
    view.rerender(inActivity("visible"));
    await act(async () => {});
    expect(fake.client.start).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Mulai" })).toBeTruthy();
    expect(counterText()).toContain("0 dari 33 bacaan");
  });

  it("does not resend complete after leaving while it was being sent", async () => {
    let resolveComplete: (r: ApiResult<unknown>) => void = () => {};
    fake.apiPost.mockImplementation((path: string) =>
      path === "/api/runs"
        ? Promise.resolve({ ok: true, data: { runId: RUN_ID } })
        : new Promise<ApiResult<unknown>>((resolve) => {
            resolveComplete = resolve;
          }),
    );
    const view = await playTo10();
    emit("listening", { type: "step-done", stepId: "lv1-tasbih" });
    await waitFor(() => expect(fake.apiPost).toHaveBeenCalledWith(`/api/runs/${RUN_ID}/complete`, {}, "token-1"));
    view.rerender(inActivity("hidden"));
    await act(async () => resolveComplete(COMPLETE_OK));
    view.rerender(inActivity("visible"));
    await act(async () => {});
    expect(fake.apiPost.mock.calls.filter(([path]) => path !== "/api/runs")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Mulai" })).toBeTruthy();
  });

  it("ignores a start that was in flight when the page was hidden, and uses the start made after return", async () => {
    const starts: Array<(r: ApiResult<unknown>) => void> = [];
    fake.apiPost.mockImplementation((path: string) =>
      path === "/api/runs"
        ? new Promise<ApiResult<unknown>>((resolve) => {
            starts.push(resolve);
          })
        : Promise.resolve(COMPLETE_OK),
    );
    const OLD_RUN = "3f2b8c1e-0000-4000-8000-00000000000a";
    const NEW_RUN = "3f2b8c1e-0000-4000-8000-00000000000b";
    const user = userEvent.setup();
    const view = render(inActivity("visible"));
    await user.click(screen.getByRole("button", { name: "Mulai" }));
    await waitFor(() => expect(starts).toHaveLength(1));
    view.rerender(inActivity("hidden"));
    view.rerender(inActivity("visible"));
    await act(async () => {});
    await user.click(screen.getByRole("button", { name: "Mulai" }));
    await waitFor(() => expect(starts).toHaveLength(2));

    await act(async () => starts[0]({ ok: true, data: { runId: OLD_RUN } }));
    expect(fake.client.start).not.toHaveBeenCalled();

    await act(async () => starts[1]({ ok: true, data: { runId: NEW_RUN } }));
    await waitFor(() => expect(fake.client.start).toHaveBeenCalledWith(1, 0, 0));
    emit("listening");
    emit("listening", { type: "step-done", stepId: "lv1-tasbih" });
    await waitFor(() => expect(fake.apiPost).toHaveBeenCalledWith(`/api/runs/${NEW_RUN}/complete`, {}, "token-1"));
    expect(fake.apiPost).not.toHaveBeenCalledWith(`/api/runs/${OLD_RUN}/complete`, {}, "token-1");
  });

  it("shows Mulai, not the old funfact card, when returning after finishing", async () => {
    const view = await playTo10();
    emit("listening", { type: "step-done", stepId: "lv1-tasbih" });
    await screen.findByRole("button", { name: /Level berikutnya/ });
    view.rerender(inActivity("hidden"));
    view.rerender(inActivity("visible"));
    await act(async () => {});
    expect(screen.queryByRole("button", { name: /Level berikutnya/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Mulai" })).toBeTruthy();
  });
});
