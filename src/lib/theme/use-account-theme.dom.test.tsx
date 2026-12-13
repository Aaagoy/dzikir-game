import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ThemePref } from "./resolve";

type FakePlayer = { isGuest: boolean; theme: ThemePref } | null;

const fake = vi.hoisted(() => ({
  auth: { uid: "u" as string | null, isGuest: true, getIdToken: async () => "token" },
  player: null as { isGuest: boolean; theme: string } | null,
  pref: "auto" as string,
  setPref: vi.fn(),
  apiPost: vi.fn(),
}));

vi.mock("@/lib/firebase/auth-provider", () => ({ useAuth: () => fake.auth }));
vi.mock("@/lib/firebase/use-player", () => ({
  usePlayer: () => ({ player: fake.player, loading: fake.player === null, error: false }),
}));
vi.mock("./theme-provider", () => ({
  useTheme: () => ({ pref: fake.pref, resolved: { theme: "fajar", variant: "day" }, setPref: fake.setPref }),
}));
vi.mock("@/lib/api/client", () => ({ apiPost: fake.apiPost }));

import { useAccountTheme } from "./use-account-theme";

function as(uid: string, isGuest: boolean, player: FakePlayer) {
  fake.auth = { uid, isGuest, getIdToken: async () => `token-${uid}` };
  fake.player = player;
}

beforeEach(() => {
  fake.pref = "auto";
  fake.setPref.mockReset();
  fake.apiPost.mockReset();
  fake.apiPost.mockResolvedValue({ ok: true, data: {} });
});

afterEach(cleanup);

describe("useAccountTheme", () => {
  it("account theme wins once per uid", () => {
    as("member-1", false, { isGuest: false, theme: "malam" });
    const { rerender } = renderHook(() => useAccountTheme());
    expect(fake.setPref).toHaveBeenCalledTimes(1);
    expect(fake.setPref).toHaveBeenCalledWith("malam");

    // A later snapshot of the same account (e.g. changed on another phone) does not override this device again.
    fake.pref = "malam";
    as("member-1", false, { isGuest: false, theme: "arcade" });
    rerender();
    expect(fake.setPref).toHaveBeenCalledTimes(1);

    // Another account signs in on this device: its theme wins once too.
    as("member-2", false, { isGuest: false, theme: "fajar" });
    rerender();
    expect(fake.setPref).toHaveBeenCalledTimes(2);
    expect(fake.setPref).toHaveBeenLastCalledWith("fajar");

    // Remounting (another page) does not apply it again.
    fake.pref = "auto";
    renderHook(() => useAccountTheme());
    expect(fake.setPref).toHaveBeenCalledTimes(2);
  });

  it("waits for the player before applying", () => {
    as("member-3", false, null);
    const { rerender } = renderHook(() => useAccountTheme());
    expect(fake.setPref).not.toHaveBeenCalled();
    as("member-3", false, { isGuest: false, theme: "arcade" });
    rerender();
    expect(fake.setPref).toHaveBeenCalledWith("arcade");
  });

  it("never overwrites a guest's local choice", () => {
    fake.pref = "malam";
    as("guest-1", true, { isGuest: true, theme: "auto" });
    renderHook(() => useAccountTheme());
    expect(fake.setPref).not.toHaveBeenCalled();
    expect(fake.apiPost).not.toHaveBeenCalled();
  });

  it("a guest who just linked keeps the local choice and sends it to the account", async () => {
    fake.pref = "malam";
    as("guest-2", true, { isGuest: true, theme: "auto" });
    const { rerender } = renderHook(() => useAccountTheme());

    // Same uid, now registered: the new account doc still has the default theme.
    as("guest-2", false, { isGuest: false, theme: "auto" });
    await act(async () => rerender());
    expect(fake.setPref).not.toHaveBeenCalled();
    expect(fake.apiPost).toHaveBeenCalledWith("/api/profile/settings", { theme: "malam" }, "token-guest-2");
  });

  it("onChange posts settings only for registered", async () => {
    as("guest-3", true, { isGuest: true, theme: "auto" });
    const guestHook = renderHook(() => useAccountTheme());
    await act(async () => guestHook.result.current.onChange("arcade"));
    expect(fake.apiPost).not.toHaveBeenCalled();
    guestHook.unmount();

    fake.pref = "fajar";
    as("member-4", false, { isGuest: false, theme: "fajar" });
    const memberHook = renderHook(() => useAccountTheme());
    await act(async () => memberHook.result.current.onChange("arcade"));
    expect(fake.apiPost).toHaveBeenCalledWith("/api/profile/settings", { theme: "arcade" }, "token-member-4");
  });

  it("onChange ignores a failed save: the local choice still holds", async () => {
    as("member-5", false, { isGuest: false, theme: "auto" });
    fake.apiPost.mockRejectedValueOnce(new Error("boom"));
    const { result, rerender } = renderHook(() => useAccountTheme());
    await act(async () => {
      expect(() => result.current.onChange("malam")).not.toThrow();
    });
    fake.auth = { ...fake.auth, getIdToken: () => Promise.reject(new Error("offline")) };
    rerender();
    await act(async () => {
      expect(() => result.current.onChange("arcade")).not.toThrow();
    });
  });

  it("a choice made before the first snapshot is not undone by it", async () => {
    as("member-6", false, null);
    const { result, rerender } = renderHook(() => useAccountTheme());
    await act(async () => result.current.onChange("arcade"));
    fake.pref = "arcade";
    as("member-6", false, { isGuest: false, theme: "fajar" });
    rerender();
    expect(fake.setPref).not.toHaveBeenCalled();
  });
});
