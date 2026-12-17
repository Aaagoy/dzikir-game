import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EMPTY_STREAK } from "@/lib/game/streak";
import { toPlayerView, type PlayerView } from "@/lib/game/player";
import { LevelMap } from "./level-map";

const player = (completedIds: number[], isGuest = true): PlayerView => ({
  ...toPlayerView(undefined, isGuest),
  completedIds,
  streak: EMPTY_STREAK,
  totalReadings: 0,
  isGuest,
});

describe("LevelMap", () => {
  it("groups levels under the four chapter headings", () => {
    render(<LevelMap player={player([])} onOpenFunfact={() => {}} />);
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings.filter((h) => h?.startsWith("Bab"))).toEqual([
      "Bab 1 · Setelah salat",
      "Bab 2 · Pagi & petang",
      "Bab 3 · Harian",
      "Bab 4 · Seratus kali sehari",
    ]);
  });

  it("links open levels to /main/{id} and locked ones nowhere", () => {
    render(<LevelMap player={player([1])} onOpenFunfact={() => {}} />);
    expect(screen.getByRole("link", { name: /^Lv 2 ·/ }).getAttribute("href")).toBe("/main/2");
    expect(screen.getByRole("link", { name: /^Lv 1 ·/ }).getAttribute("href")).toBe("/main/1");
    expect(screen.queryByRole("link", { name: /^Lv 3 ·/ })).toBeNull();
  });

  it("lists a guest's levels past the trial by title, with one Daftar link per chapter", () => {
    render(<LevelMap player={player([])} onOpenFunfact={() => {}} />);
    expect(screen.queryByRole("link", { name: /^Lv 4 ·/ })).toBeNull();
    expect(screen.getByText("Lv 4 · Istighfar dan Allahumma antas-salam")).toBeTruthy();
    const daftar = screen.getAllByRole("link", { name: /^Daftar, buka/ });
    expect(daftar.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Daftar, buka 4 level lagi", "/daftar"],
      ["Daftar, buka 5 level ini", "/daftar"],
      ["Daftar, buka 5 level ini", "/daftar"],
      ["Daftar, buka 3 level ini", "/daftar"],
    ]);
  });

  it("lists every level as a row for a registered player, with no Daftar link", () => {
    render(<LevelMap player={player([], false)} onOpenFunfact={() => {}} />);
    expect(screen.getAllByRole("listitem").length).toBe(20);
    expect(screen.queryByRole("link", { name: /^Daftar/ })).toBeNull();
  });

  it("leads to the next level from a card on top: 'Mulai dari sini' first, then 'Lanjut main'", () => {
    const { unmount } = render(<LevelMap player={player([])} onOpenFunfact={() => {}} />);
    expect(screen.getByRole("heading", { name: "Mulai dari sini" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Main Lv 1 · Subhanallah" }).getAttribute("href")).toBe("/main/1");
    unmount();
    render(<LevelMap player={player([1, 2])} onOpenFunfact={() => {}} />);
    expect(screen.getByRole("heading", { name: "Lanjut main" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /^Main Lv 3 ·/ }).getAttribute("href")).toBe("/main/3");
  });

  it("invites a guest who finished the trial to register, instead of a next level", () => {
    render(<LevelMap player={player([1, 2, 3])} onOpenFunfact={() => {}} />);
    expect(screen.getByRole("heading", { name: "Tiga level percobaan sudah selesai" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /^Main Lv/ })).toBeNull();
    expect(screen.queryByRole("link", { name: "Nanti saja" })).toBeNull();
  });

  it("opens the funfact of a completed level from its book button", async () => {
    const user = userEvent.setup();
    const onOpenFunfact = vi.fn();
    render(<LevelMap player={player([1])} onOpenFunfact={onOpenFunfact} />);
    expect(screen.queryByRole("button", { name: /^Funfact Lv 2/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: /^Funfact Lv 1/ }));
    expect(onOpenFunfact).toHaveBeenCalledWith(1);
  });
});
