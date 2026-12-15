import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toPlayerView, type PlayerView } from "@/lib/game/player";
import type { ThemePref } from "./resolve";

const fake = vi.hoisted(() => ({
  auth: { uid: "u" as string | null, isGuest: true, getIdToken: async () => "token" },
  pref: "auto" as string,
  setPref: vi.fn(),
  apiPost: vi.fn(),
  usePlayer: vi.fn(),
}));

vi.mock("@/lib/firebase/auth-provider", () => ({ useAuth: () => fake.auth }));
// The hooks must never subscribe to the player themselves.
vi.mock("@/lib/firebase/use-player", () => ({ usePlayer: fake.usePlayer }));
vi.mock("./theme-provider", () => ({
  useTheme: () => ({ pref: fake.pref, resolved: { theme: "fajar", variant: "day" }, setPref: fake.setPref }),
}));
vi.mock("@/lib/api/client", () => ({ apiPost: fake.apiPost }));

import { SAVE_THEME_DEBOUNCE_MS, useApplyAccountTheme, useSaveAccountTheme } from "./use-account-theme";

const view = (isGuest: boolean, theme: ThemePref): PlayerView => ({ ...toPlayerView({ theme }, isGuest) });

function as(uid: string, isGuest: boolean) {
  fake.auth = { uid, isGuest, getIdToken: async () => `token-${uid}` };
}

beforeEach(() => {
  fake.pref = "auto";
  fake.setPref.mockReset();
  fake.apiPost.mockReset();
  fake.apiPost.mockResolvedValue({ ok: true, data: {} });
  fake.usePlayer.mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  expect(fake.usePlayer).not.toHaveBeenCalled();
});

describe("useApplyAccountTheme", () => {
  it("account theme wins once per uid", () => {
    as("member-1", false);
    const { rerender } = renderHook(({ player }) => useApplyAccountTheme(player), {
      initialProps: { player: view(false, "malam") },
    });
    expect(fake.setPref).toHaveBeenCalledTimes(1);
    expect(fake.setPref).toHaveBeenCalledWith("malam");

    // A later snapshot of the same account (e.g. changed on another phone) does not override this device again.
    fake.pref = "malam";
    rerender({ player: view(false, "arcade") });
    expect(fake.setPref).toHaveBeenCalledTimes(1);

    // Another account signs in on this device: its theme wins once too.
    as("member-2", false);
    rerender({ player: view(false, "fajar") });
    expect(fake.setPref).toHaveBeenCalledTimes(2);
    expect(fake.setPref).toHaveBeenLastCalledWith("fajar");

    // Remounting (another page) does not apply it again.
    fake.pref = "auto";
    renderHook(() => useApplyAccountTheme(view(false, "fajar")));
    expect(fake.setPref).toHaveBeenCalledTimes(2);
  });

  it("signing out and back in to the same account in this tab applies the account theme once again", () => {
    as("member-7", false);
    const { rerender } = renderHook(({ player }) => useApplyAccountTheme(player), {
      initialProps: { player: view(false, "malam") as PlayerView | null },
    });
    expect(fake.setPref).toHaveBeenCalledTimes(1);
    fake.pref = "malam";

    // Signed out: a fresh guest, who picks a local theme.
    as("guest-7", true);
    rerender({ player: view(true, "auto") });
    fake.pref = "arcade";
    rerender({ player: view(true, "auto") });
    expect(fake.setPref).toHaveBeenCalledTimes(1);

    // Signed in to the same account again: its theme wins once more, and only once.
    as("member-7", false);
    rerender({ player: null });
    rerender({ player: view(false, "malam") });
    expect(fake.setPref).toHaveBeenCalledTimes(2);
    expect(fake.setPref).toHaveBeenLastCalledWith("malam");
    fake.pref = "malam";
    rerender({ player: view(false, "fajar") });
    expect(fake.setPref).toHaveBeenCalledTimes(2);
  });

  it("waits for the player before applying", () => {
    as("member-3", false);
    const { rerender } = renderHook(({ player }) => useApplyAccountTheme(player), {
      initialProps: { player: null as PlayerView | null },
    });
    expect(fake.setPref).not.toHaveBeenCalled();
    rerender({ player: view(false, "arcade") });
    expect(fake.setPref).toHaveBeenCalledWith("arcade");
  });

  it("never overwrites a guest's local choice", () => {
    fake.pref = "malam";
    as("guest-1", true);
    renderHook(() => useApplyAccountTheme(view(true, "auto")));
    expect(fake.setPref).not.toHaveBeenCalled();
    expect(fake.apiPost).not.toHaveBeenCalled();
  });

  it("a guest who just linked keeps the local choice and does not save it again (afterLink did)", () => {
    fake.pref = "malam";
    as("guest-2", true);
    const { rerender } = renderHook(({ player }) => useApplyAccountTheme(player), {
      initialProps: { player: view(true, "auto") },
    });
    as("guest-2", false);
    rerender({ player: view(false, "auto") });
    expect(fake.setPref).not.toHaveBeenCalled();
    expect(fake.apiPost).not.toHaveBeenCalled();
  });

  it("a choice made before the first snapshot is not undone by it", () => {
    vi.useFakeTimers();
    as("member-6", false);
    const save = renderHook(() => useSaveAccountTheme());
    act(() => save.result.current.onChange("arcade"));
    fake.pref = "arcade";
    renderHook(() => useApplyAccountTheme(view(false, "fajar")));
    expect(fake.setPref).not.toHaveBeenCalled();
  });
});

describe("useSaveAccountTheme", () => {
  it("onChange posts settings only for registered", async () => {
    vi.useFakeTimers();
    as("guest-3", true);
    const guestHook = renderHook(() => useSaveAccountTheme());
    act(() => guestHook.result.current.onChange("arcade"));
    await act(async () => vi.advanceTimersByTimeAsync(SAVE_THEME_DEBOUNCE_MS));
    expect(fake.apiPost).not.toHaveBeenCalled();
    guestHook.unmount();
    expect(fake.apiPost).not.toHaveBeenCalled();

    as("member-4", false);
    const memberHook = renderHook(() => useSaveAccountTheme());
    act(() => memberHook.result.current.onChange("arcade"));
    await act(async () => vi.advanceTimersByTimeAsync(SAVE_THEME_DEBOUNCE_MS));
    expect(fake.apiPost).toHaveBeenCalledWith("/api/profile/settings", { theme: "arcade" }, "token-member-4");
  });

  it("onChange is debounced: only the last choice is saved", async () => {
    vi.useFakeTimers();
    as("member-7", false);
    const { result } = renderHook(() => useSaveAccountTheme());
    act(() => result.current.onChange("fajar"));
    await act(async () => vi.advanceTimersByTimeAsync(SAVE_THEME_DEBOUNCE_MS - 100));
    act(() => result.current.onChange("malam"));
    act(() => result.current.onChange("arcade"));
    await act(async () => vi.advanceTimersByTimeAsync(SAVE_THEME_DEBOUNCE_MS - 1));
    expect(fake.apiPost).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(fake.apiPost).toHaveBeenCalledTimes(1);
    expect(fake.apiPost).toHaveBeenCalledWith("/api/profile/settings", { theme: "arcade" }, "token-member-7");
  });

  it("a choice still waiting is saved when the component unmounts", async () => {
    vi.useFakeTimers();
    as("member-8", false);
    const { result, unmount } = renderHook(() => useSaveAccountTheme());
    act(() => result.current.onChange("malam"));
    unmount();
    await act(async () => {});
    expect(fake.apiPost).toHaveBeenCalledWith("/api/profile/settings", { theme: "malam" }, "token-member-8");
  });

  it("onChange ignores a failed save: the local choice still holds", async () => {
    vi.useFakeTimers();
    as("member-5", false);
    fake.apiPost.mockRejectedValueOnce(new Error("boom"));
    const { result, rerender } = renderHook(() => useSaveAccountTheme());
    act(() => result.current.onChange("malam"));
    await act(async () => vi.advanceTimersByTimeAsync(SAVE_THEME_DEBOUNCE_MS));
    fake.auth = { ...fake.auth, getIdToken: () => Promise.reject(new Error("offline")) };
    rerender();
    act(() => result.current.onChange("arcade"));
    await act(async () => vi.advanceTimersByTimeAsync(SAVE_THEME_DEBOUNCE_MS));
    expect(fake.apiPost).toHaveBeenCalledTimes(1);
  });
});
