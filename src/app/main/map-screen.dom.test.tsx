import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Activity, StrictMode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setAccountFlash } from "@/lib/firebase/account-flash";
import { toPlayerView, type PlayerView } from "@/lib/game/player";
import { EMPTY_STREAK } from "@/lib/game/streak";

const fake = vi.hoisted(() => ({
  auth: { uid: "guest-1" as string | null, isGuest: true, ready: true, getIdToken: async () => "t" },
  player: { player: null as unknown, loading: false, error: false },
  setPref: vi.fn(),
}));

vi.mock("@/lib/firebase/auth-provider", () => ({ useAuth: () => fake.auth }));
vi.mock("@/lib/firebase/use-player", () => ({ usePlayer: () => fake.player }));
vi.mock("@/lib/theme/theme-provider", () => ({
  useTheme: () => ({ pref: "auto", resolved: { theme: "fajar", variant: "day" }, setPref: fake.setPref }),
}));

import { MapScreen } from "./map-screen";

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

const guest = (over: Partial<PlayerView>): PlayerView => ({
  ...toPlayerView(undefined, true),
  completedIds: [],
  streak: EMPTY_STREAK,
  totalReadings: 0,
  isGuest: true,
  ...over,
});

beforeEach(() => {
  // 2026-12-13 10.00 WIB
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-13T03:00:00Z"));
  fake.auth = { uid: "guest-1", isGuest: true, ready: true, getIdToken: async () => "t" };
  fake.player = { player: guest({}), loading: false, error: false };
  fake.setPref.mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("MapScreen", () => {
  it("applies a registered player's account theme once per uid", () => {
    fake.auth = { uid: "member-map", isGuest: false, ready: true, getIdToken: async () => "t" };
    fake.player = { player: { ...toPlayerView({ theme: "malam" }, false) }, loading: false, error: false };
    const first = render(<MapScreen />);
    expect(fake.setPref).toHaveBeenCalledTimes(1);
    expect(fake.setPref).toHaveBeenCalledWith("malam");
    first.unmount();

    // Coming back to the map later in the session does not apply it again.
    render(<MapScreen />);
    expect(fake.setPref).toHaveBeenCalledTimes(1);
  });

  it("asks a registered player without a nickname to complete the profile", () => {
    fake.auth = { uid: "member-no-name", isGuest: false, ready: true, getIdToken: async () => "t" };
    fake.player = { player: toPlayerView({}, false), loading: false, error: false };
    const view = render(<MapScreen />);
    expect(screen.getByRole("heading", { name: "Lengkapi profil" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Pilih nickname" }).getAttribute("href")).toBe("/lengkapi-profil");
    view.unmount();

    // Not for a player with a nickname, a guest, or a snapshot still read as the guest from before linking.
    for (const [isGuest, player] of [
      [false, toPlayerView({ nickname: "Hamba" }, false)],
      [true, guest({})],
      [false, guest({})],
    ] as const) {
      fake.auth = { uid: "member-no-name", isGuest, ready: true, getIdToken: async () => "t" };
      fake.player = { player, loading: false, error: false };
      const next = render(<MapScreen />);
      expect(screen.queryByRole("heading", { name: "Lengkapi profil" })).toBeNull();
      next.unmount();
    }
  });

  it("shows the account message once: not again after the page is hidden and shown (Activity)", async () => {
    setAccountFlash({ kind: "success", message: "Progres tamu digabung ke akunmu" });
    const view = render(
      <Activity mode="visible">
        <MapScreen />
      </Activity>,
    );
    expect(screen.getByText("Progres tamu digabung ke akunmu")).toBeTruthy();
    await act(async () => {}); // the task that took the message ends

    view.rerender(
      <Activity mode="hidden">
        <MapScreen />
      </Activity>,
    );
    view.rerender(
      <Activity mode="visible">
        <MapScreen />
      </Activity>,
    );
    await act(async () => {});
    expect(screen.queryByText("Progres tamu digabung ke akunmu")).toBeNull();
  });

  it("keeps the account message under Strict Mode, then still drops it after a hide and show", async () => {
    setAccountFlash({ kind: "error", message: "Kamu sudah masuk, tapi progres tamu belum berhasil digabung." });
    const tree = (mode: "visible" | "hidden") => (
      <StrictMode>
        <Activity mode={mode}>
          <MapScreen />
        </Activity>
      </StrictMode>
    );
    const view = render(tree("visible"));
    await act(async () => {});
    expect(screen.getByRole("alert").textContent).toContain("progres tamu belum berhasil digabung");

    view.rerender(tree("hidden"));
    view.rerender(tree("visible"));
    await act(async () => {});
    expect(screen.queryByText(/progres tamu belum berhasil digabung/)).toBeNull();
  });

  it("leaves a guest's theme alone", () => {
    fake.player = { player: guest({ theme: "arcade" }), loading: false, error: false };
    render(<MapScreen />);
    expect(fake.setPref).not.toHaveBeenCalled();
  });

  it("shows a loading state until auth and the player doc are ready", () => {
    fake.auth = { ...fake.auth, ready: false };
    fake.player = { player: null, loading: true, error: false };
    render(<MapScreen />);
    expect(screen.getByRole("status").textContent).toBe("Memuat peta level…");
    expect(screen.queryByRole("link", { name: /^Lv 1 ·/ })).toBeNull();
  });

  it("opens Lv 1 for a brand-new guest, with no streak badge before the first finish", () => {
    render(<MapScreen />);
    expect(screen.getByRole("link", { name: /^Lv 1 ·/ }).getAttribute("href")).toBe("/main/1");
    expect(screen.queryByText(/^Streak/)).toBeNull();
    expect(screen.queryByText(/supaya streak/)).toBeNull();
  });

  it("nudges gently when yesterday's streak is not yet kept today", () => {
    fake.player = {
      player: guest({ completedIds: [1], streak: { current: 4, best: 4, lastActiveDate: "2026-12-12", since: "2026-12-09" } }),
      loading: false,
      error: false,
    };
    render(<MapScreen />);
    expect(screen.getByText("Main satu level hari ini supaya streak 4 hari kamu tidak putus.")).toBeTruthy();
    expect(screen.getByText("Streak 4 hari")).toBeTruthy();
  });

  it("shows a broken streak as 0 and does not nudge", () => {
    fake.player = {
      player: guest({ completedIds: [1], streak: { current: 4, best: 4, lastActiveDate: "2026-12-10", since: "2026-12-07" } }),
      loading: false,
      error: false,
    };
    render(<MapScreen />);
    expect(screen.getByText("Streak 0 hari")).toBeTruthy();
    expect(screen.queryByText(/supaya streak/)).toBeNull();
  });

  it("opens a completed level's funfact in a dialog and closes it", async () => {
    vi.useRealTimers(); // user-event needs real timers
    fake.player = { player: guest({ completedIds: [1] }), loading: false, error: false };
    const user = userEvent.setup();
    render(<MapScreen />);
    await user.click(screen.getByRole("button", { name: "Funfact Lv 1 · Subhanallah" }));
    const dialog = screen.getByRole("dialog", { name: "Funfact Lv 1 · Subhanallah" });
    expect(dialog.textContent).toContain("HR Muslim 597");
    await user.click(screen.getByRole("button", { name: "Tutup" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("remembers on this browser that the player has progress, so the home page leads to the map", () => {
    localStorage.clear();
    render(<MapScreen />);
    expect(localStorage.getItem("jariyah:played")).toBeNull();
    cleanup();
    fake.player = { player: guest({ completedIds: [1] }), loading: false, error: false };
    render(<MapScreen />);
    expect(localStorage.getItem("jariyah:played")).toBe("1");
    localStorage.clear();
  });

  it("says so when the guest sign-in failed", () => {
    fake.auth = { ...fake.auth, uid: null };
    fake.player = { player: null, loading: false, error: false };
    render(<MapScreen />);
    expect(screen.getByRole("alert").textContent).toContain("Tidak bisa masuk sebagai tamu");
    expect(screen.getByRole("button", { name: "Muat ulang" })).toBeTruthy();
  });

  it("offers a reload when the map is still loading after 15 s, and not before", () => {
    vi.useFakeTimers();
    fake.auth = { ...fake.auth, ready: false };
    fake.player = { player: null, loading: true, error: false };
    render(<MapScreen />);
    act(() => vi.advanceTimersByTime(14_000));
    expect(screen.getByText("Memuat peta level…")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Muat ulang" })).toBeNull();
    act(() => vi.advanceTimersByTime(1_000));
    expect(screen.getByRole("alert").textContent).toBe("Peta level belum termuat juga. Muat ulang halaman untuk mencoba lagi.");
    expect(screen.getByRole("button", { name: "Muat ulang" })).toBeTruthy();
    expect(screen.queryByText("Memuat peta level…")).toBeNull();
  });

  it("says progress could not be loaded instead of showing an empty map", () => {
    fake.player = { player: null, loading: false, error: true };
    render(<MapScreen />);
    expect(screen.getByRole("alert").textContent).toBe("Tidak bisa memuat progres. Muat ulang halaman. Kalau masih gagal, periksa koneksi internet.");
    expect(screen.queryByRole("link", { name: /^Lv 1 ·/ })).toBeNull();
    expect(screen.queryByText("Memuat peta level…")).toBeNull();
  });

  it("rolls the streak and the nudge over at 00.00 WIB without a reload (60 s tick)", () => {
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(new Date("2026-12-13T16:59:30Z")); // 23.59.30 WIB, 13 Dec
    fake.player = {
      player: guest({ completedIds: [1], streak: { current: 4, best: 4, lastActiveDate: "2026-12-12", since: "2026-12-09" } }),
      loading: false,
      error: false,
    };
    render(<MapScreen />);
    expect(screen.getByText("Streak 4 hari")).toBeTruthy();
    expect(screen.getByText(/supaya streak 4 hari/)).toBeTruthy();

    act(() => vi.advanceTimersByTime(60_000)); // 00.00.30 WIB, 14 Dec: yesterday's streak is now broken

    expect(screen.getByText("Streak 0 hari")).toBeTruthy();
    expect(screen.queryByText(/supaya streak/)).toBeNull();
  });

  it("re-reads the date when the tab becomes visible again", () => {
    fake.player = {
      player: guest({ completedIds: [1], streak: { current: 4, best: 4, lastActiveDate: "2026-12-13", since: "2026-12-10" } }),
      loading: false,
      error: false,
    };
    render(<MapScreen />);
    expect(screen.queryByText(/supaya streak/)).toBeNull();

    vi.setSystemTime(new Date("2026-12-14T03:00:00Z")); // the phone slept until the next morning
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(screen.getByText("Main satu level hari ini supaya streak 4 hari kamu tidak putus.")).toBeTruthy();
  });

  it("closes the funfact dialog when the page is hidden, and it stays closed on return", async () => {
    vi.useRealTimers();
    fake.player = { player: guest({ completedIds: [1] }), loading: false, error: false };
    const user = userEvent.setup();
    const view = render(
      <Activity mode="visible">
        <MapScreen />
      </Activity>,
    );
    await user.click(screen.getByRole("button", { name: "Funfact Lv 1 · Subhanallah" }));
    const dialog = view.container.querySelector("dialog")!;
    expect(dialog.open).toBe(true);
    view.rerender(
      <Activity mode="hidden">
        <MapScreen />
      </Activity>,
    );
    expect(dialog.open).toBe(false);
    view.rerender(
      <Activity mode="visible">
        <MapScreen />
      </Activity>,
    );
    expect(view.container.querySelector("dialog")).toBeNull();
  });

  it("keeps the funfact dialog open under Strict Mode, whose extra effect cleanup closes it once", async () => {
    vi.useRealTimers();
    // Like a browser: close() fires a "close" event later, and that event is not cancelled by a showModal() meanwhile.
    const proto = HTMLDialogElement.prototype;
    const originalClose = proto.close;
    proto.close = function (this: HTMLDialogElement) {
      this.removeAttribute("open");
      setTimeout(() => this.dispatchEvent(new Event("close")), 0);
    };
    try {
      fake.player = { player: guest({ completedIds: [1] }), loading: false, error: false };
      const user = userEvent.setup();
      render(
        <StrictMode>
          <MapScreen />
        </StrictMode>,
      );
      await user.click(screen.getByRole("button", { name: "Funfact Lv 1 · Subhanallah" }));
      await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
      expect(screen.getByRole("dialog", { name: "Funfact Lv 1 · Subhanallah" })).toBeTruthy();
    } finally {
      proto.close = originalClose;
    }
  });
});
