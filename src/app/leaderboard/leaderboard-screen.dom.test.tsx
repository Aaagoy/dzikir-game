import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { Activity } from "react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BoardRow } from "@/lib/game/leaderboard";
import { toPlayerView, type PlayerView } from "@/lib/game/player";

const fake = vi.hoisted(() => ({
  load: vi.fn(),
  apiGet: vi.fn(),
  setPref: vi.fn(),
  auth: {} as Record<string, unknown>,
  player: { player: null as unknown, loading: false, error: false },
}));

vi.mock("@/lib/firebase/leaderboard-query", () => ({ loadLeaderboard: fake.load }));
vi.mock("@/lib/api/client", () => ({ apiGet: fake.apiGet }));
vi.mock("@/lib/firebase/auth-provider", () => ({ useAuth: () => fake.auth }));
vi.mock("@/lib/firebase/use-player", () => ({ usePlayer: () => fake.player }));
vi.mock("@/lib/theme/theme-provider", () => ({
  useTheme: () => ({ pref: "auto", resolved: { theme: "fajar", variant: "day" }, setPref: fake.setPref }),
}));

import { LeaderboardScreen } from "./leaderboard-screen";

// 2026-12-14 10.00 WIB
const TODAY = "2026-12-14";
const PHOTO = "data:image/webp;base64,UklGRg==";

const row = (uid: string, over: Partial<BoardRow> = {}): BoardRow => ({
  uid,
  nickname: uid,
  currentStreak: 5,
  bestStreak: 5,
  totalReadings: 100,
  lastActiveDate: TODAY,
  streakSince: "2026-12-10",
  ...over,
});

function setGuest() {
  fake.auth = { uid: "guest-1", isGuest: true, ready: true, getIdToken: async () => "guest-token" };
  fake.player = { player: toPlayerView(undefined, true), loading: false, error: false };
}

function setMember(over: Partial<PlayerView> = {}) {
  fake.auth = { uid: "me-1", isGuest: false, ready: true, getIdToken: async () => "member-token" };
  fake.player = { player: { ...toPlayerView({ nickname: "Zahra" }, false), ...over }, loading: false, error: false };
}

async function topList() {
  return screen.findByRole("list", { name: "50 teratas" });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-14T03:00:00Z"));
  fake.load.mockReset();
  fake.apiGet.mockReset();
  fake.setPref.mockReset();
  setGuest();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("LeaderboardScreen", () => {
  it("broken streak row shows 0 and sorts below", async () => {
    fake.load.mockResolvedValue([
      row("Stale", { currentStreak: 30, lastActiveDate: "2026-12-12", totalReadings: 9999 }),
      row("Live", { currentStreak: 5 }),
    ]);
    render(<LeaderboardScreen />);

    const items = within(await topList()).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByText("Live")).toBeTruthy();
    expect(within(items[0]).getByText("Streak 5 hari")).toBeTruthy();
    expect(within(items[1]).getByText("Stale")).toBeTruthy();
    expect(within(items[1]).getByText("Streak 0 hari")).toBeTruthy();
    expect(within(items[1]).getByText("9.999 bacaan")).toBeTruthy();
  });

  it("me row appended when outside top 50", async () => {
    setMember();
    fake.load.mockResolvedValue(Array.from({ length: 50 }, (_, i) => row(`p${i}`, { totalReadings: 1000 - i })));
    fake.apiGet.mockResolvedValue({ ok: true, data: { rank: 73, shownStreak: 2, totalReadings: 40 } });
    render(<LeaderboardScreen />);

    expect(within(await topList()).getAllByRole("listitem")).toHaveLength(50);
    const mine = await screen.findByRole("region", { name: "Posisi kamu" });
    expect(fake.apiGet).toHaveBeenCalledWith("/api/leaderboard/me", "member-token");
    const item = await within(mine).findByRole("listitem");
    expect(within(item).getByText("73")).toBeTruthy();
    expect(within(item).getByText("Zahra")).toBeTruthy();
    expect(within(item).getByText("Kamu")).toBeTruthy();
    expect(within(item).getByText("Streak 2 hari")).toBeTruthy();
    expect(within(item).getByText("40 bacaan")).toBeTruthy();
  });

  it("me row is marked in place when inside the top 50", async () => {
    setMember();
    fake.load.mockResolvedValue([row("Ali", { currentStreak: 9 }), row("me-1", { nickname: "Zahra" })]);
    render(<LeaderboardScreen />);

    const items = within(await topList()).getAllByRole("listitem");
    expect(within(items[1]).getByText("Kamu")).toBeTruthy();
    expect(within(items[0]).queryByText("Kamu")).toBeNull();
    expect(screen.queryByRole("region", { name: "Posisi kamu" })).toBeNull();
    expect(fake.apiGet).not.toHaveBeenCalled();
  });

  it("guest sees the register prompt, not a me row", async () => {
    fake.load.mockResolvedValue([row("Ali")]);
    render(<LeaderboardScreen />);

    await topList();
    expect(screen.getByRole("heading", { name: "Daftar supaya bisa masuk leaderboard" })).toBeTruthy();
    const prompt = screen.getByRole("region", { name: "Daftar supaya bisa masuk leaderboard" });
    expect(within(prompt).getByRole("link", { name: "Daftar" }).getAttribute("href")).toBe("/daftar");
    expect(screen.queryByRole("region", { name: "Posisi kamu" })).toBeNull();
    expect(screen.queryByText("Kamu")).toBeNull();
    expect(fake.apiGet).not.toHaveBeenCalled();
  });

  it("never renders a photo", async () => {
    setMember({ avatar: PHOTO });
    fake.load.mockResolvedValue([row("me-1", { nickname: "Zahra" }), row("Ali")]);
    const view = render(<LeaderboardScreen />);

    await topList();
    expect(view.container.querySelector("img")).toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("a hidden player gets a neutral note and no rank request", async () => {
    setMember({ hideFromLeaderboard: true });
    fake.load.mockResolvedValue([row("Ali")]);
    render(<LeaderboardScreen />);

    await topList();
    expect(screen.getByText(/Kamu memilih tidak tampil di leaderboard/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ubah di profil" }).getAttribute("href")).toBe("/profil");
    expect(fake.apiGet).not.toHaveBeenCalled();
  });

  it("a registered player without a nickname is asked to pick one", async () => {
    setMember({ nickname: null });
    fake.load.mockResolvedValue([row("Ali")]);
    render(<LeaderboardScreen />);

    await topList();
    expect(screen.getByRole("link", { name: "Pilih nickname" }).getAttribute("href")).toBe("/lengkapi-profil");
    expect(fake.apiGet).not.toHaveBeenCalled();
  });

  it("shows an empty state", async () => {
    fake.load.mockResolvedValue([]);
    render(<LeaderboardScreen />);
    expect(await screen.findByText("Belum ada pemain di leaderboard.")).toBeTruthy();
    expect(screen.queryByRole("list", { name: "50 teratas" })).toBeNull();
  });

  it("shows the offline message and tries again", async () => {
    fake.load.mockRejectedValueOnce(new Error("offline")).mockResolvedValue([row("Ali")]);
    const user = userEvent.setup();
    render(<LeaderboardScreen />);

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Tidak bisa memuat leaderboard. Periksa koneksi, lalu coba lagi.",
    );
    await user.click(screen.getByRole("button", { name: "Coba lagi" }));
    await topList();
    expect(fake.load).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows a loading state first", () => {
    fake.load.mockReturnValue(new Promise(() => {}));
    render(<LeaderboardScreen />);
    expect(screen.getByRole("status").textContent).toBe("Memuat leaderboard…");
  });

  const STALE_NOTE = "Peringkat diperbarui setiap tengah malam WIB, jadi urutan bisa sedikit berbeda sampai saat itu.";
  const outsideTop = () => Array.from({ length: 50 }, (_, i) => row(`p${i}`, { totalReadings: 1000 - i }));

  it("notes that ranks catch up at midnight when a stored streak is stale, also under Posisi kamu", async () => {
    setMember();
    fake.load.mockResolvedValue([
      ...outsideTop().slice(1),
      row("Stale", { currentStreak: 30, lastActiveDate: "2026-12-12" }),
    ]);
    fake.apiGet.mockResolvedValue({ ok: true, data: { rank: 73, shownStreak: 2, totalReadings: 40 } });
    render(<LeaderboardScreen />);

    await topList();
    const mine = await screen.findByRole("region", { name: "Posisi kamu" });
    expect(screen.getAllByText(STALE_NOTE)).toHaveLength(2);
    expect(within(mine).getByText(STALE_NOTE)).toBeTruthy();
  });

  it("shows no stale note when every stored streak is live", async () => {
    setMember();
    fake.load.mockResolvedValue(outsideTop());
    fake.apiGet.mockResolvedValue({ ok: true, data: { rank: 73, shownStreak: 2, totalReadings: 40 } });
    render(<LeaderboardScreen />);

    await screen.findByRole("region", { name: "Posisi kamu" });
    expect(screen.queryByText(STALE_NOTE)).toBeNull();
  });

  it("shows a placeholder while the own rank loads", async () => {
    setMember();
    fake.load.mockResolvedValue(outsideTop());
    fake.apiGet.mockReturnValue(new Promise(() => {}));
    render(<LeaderboardScreen />);

    const mine = await screen.findByRole("region", { name: "Posisi kamu" });
    expect(within(mine).getByRole("status").textContent).toBe("Memuat posisimu…");
  });

  it("rank null from the server shows a neutral note", async () => {
    setMember();
    fake.load.mockResolvedValue(outsideTop());
    fake.apiGet.mockResolvedValue({ ok: true, data: { rank: null } });
    render(<LeaderboardScreen />);

    const mine = await screen.findByRole("region", { name: "Posisi kamu" });
    expect(await within(mine).findByText("Posisimu belum tersedia. Coba lagi sebentar lagi.")).toBeTruthy();
    expect(within(mine).queryByRole("listitem")).toBeNull();
  });

  it("a server error shows a neutral message, and Coba lagi asks again", async () => {
    setMember();
    fake.load.mockResolvedValue(outsideTop());
    fake.apiGet
      .mockResolvedValueOnce({ ok: false, error: { code: "INTERNAL", message: "Terjadi gangguan. Coba lagi." } })
      .mockResolvedValue({ ok: true, data: { rank: 73, shownStreak: 2, totalReadings: 40 } });
    const user = userEvent.setup();
    render(<LeaderboardScreen />);

    const mine = await screen.findByRole("region", { name: "Posisi kamu" });
    expect(await within(mine).findByText("Posisimu belum bisa ditampilkan.")).toBeTruthy();
    expect(within(mine).queryByText(/Periksa koneksi/)).toBeNull();
    await user.click(within(mine).getByRole("button", { name: "Coba lagi" }));
    expect(await within(mine).findByText("73")).toBeTruthy();
    expect(fake.apiGet).toHaveBeenCalledTimes(2);
  });

  it("a network failure keeps the connection message", async () => {
    setMember();
    fake.load.mockResolvedValue(outsideTop());
    fake.apiGet.mockResolvedValue({ ok: false, error: { code: "NETWORK", message: "Tidak ada koneksi. Coba lagi." } });
    render(<LeaderboardScreen />);

    const mine = await screen.findByRole("region", { name: "Posisi kamu" });
    expect(await within(mine).findByText("Posisimu belum bisa dimuat. Periksa koneksi, lalu coba lagi.")).toBeTruthy();
  });

  it("a player who just hid is left out of a read kept from before", async () => {
    setMember({ hideFromLeaderboard: true });
    fake.load.mockResolvedValue([row("Ali", { currentStreak: 9 }), row("me-1", { nickname: "Zahra" })]);
    render(<LeaderboardScreen />);

    const items = within(await topList()).getAllByRole("listitem");
    expect(items).toHaveLength(1);
    expect(screen.queryByText("Zahra")).toBeNull();
  });

  it("does not flash an old rank when the hidden page comes back", async () => {
    setMember();
    fake.load.mockResolvedValue(outsideTop());
    fake.apiGet.mockResolvedValueOnce({ ok: true, data: { rank: 73, shownStreak: 2, totalReadings: 40 } });
    const view = render(
      <Activity mode="visible">
        <LeaderboardScreen />
      </Activity>,
    );
    await screen.findByText("73");

    fake.apiGet.mockReturnValue(new Promise(() => {}));
    view.rerender(
      <Activity mode="hidden">
        <LeaderboardScreen />
      </Activity>,
    );
    await act(async () => {
      view.rerender(
        <Activity mode="visible">
          <LeaderboardScreen />
        </Activity>,
      );
    });
    const mine = await screen.findByRole("region", { name: "Posisi kamu" });
    expect(within(mine).queryByText("73")).toBeNull();
    expect(within(mine).getByRole("status").textContent).toBe("Memuat posisimu…");
  });

  it("applies a registered player's account theme", async () => {
    setMember({ theme: "arcade" });
    fake.auth = { ...fake.auth, uid: "me-theme" };
    fake.load.mockResolvedValue([]);
    render(<LeaderboardScreen />);
    await waitFor(() => expect(fake.setPref).toHaveBeenCalledWith("arcade"));
  });
});
