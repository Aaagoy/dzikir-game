import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EMPTY_STREAK } from "@/lib/game/streak";
import type { PlayerView } from "@/lib/game/player";
import { LevelMap, levelNodeStates } from "./level-map";

const player = (completedIds: number[], isGuest = true): PlayerView => ({
  completedIds,
  streak: EMPTY_STREAK,
  totalReadings: 0,
  isGuest,
});

describe("levelNodeStates", () => {
  it("a brand-new guest: Lv 1 current, Lv 2-3 locked, Lv 4+ trial-locked", () => {
    const s = levelNodeStates(player([]));
    expect(s.get(1)).toBe("current");
    expect(s.get(2)).toBe("locked");
    expect(s.get(3)).toBe("locked");
    expect(s.get(4)).toBe("trial-locked");
    expect(s.get(20)).toBe("trial-locked");
  });

  it("current is the lowest unlocked level not yet completed", () => {
    const s = levelNodeStates(player([1, 2], false));
    expect(s.get(1)).toBe("completed");
    expect(s.get(2)).toBe("completed");
    expect(s.get(3)).toBe("current");
    expect(s.get(4)).toBe("locked");
  });

  it("a guest who finished the trial has no current level", () => {
    const s = levelNodeStates(player([1, 2, 3]));
    expect([...s.values()]).not.toContain("current");
    expect(s.get(4)).toBe("trial-locked");
  });
});

describe("LevelMap", () => {
  it("groups levels under the four chapter headings", () => {
    render(<LevelMap player={player([])} onOpenFunfact={() => {}} />);
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual([
      "Bab 1 · Setelah salat",
      "Bab 2 · Pagi & petang",
      "Bab 3 · Harian",
      "Bab 4 · Seratus kali sehari",
    ]);
  });

  it("links open levels to /main/{id}, trial-locked ones to /daftar, and locked ones nowhere", () => {
    render(<LevelMap player={player([1])} onOpenFunfact={() => {}} />);
    expect(screen.getByRole("link", { name: /^Lv 2 ·/ }).getAttribute("href")).toBe("/main/2");
    expect(screen.getByRole("link", { name: /^Lv 1 ·/ }).getAttribute("href")).toBe("/main/1");
    const lv4 = screen.getByRole("link", { name: /^Lv 4 ·/ });
    expect(lv4.getAttribute("href")).toBe("/daftar");
    expect(within(lv4).getByText("Daftar")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /^Lv 3 ·/ })).toBeNull();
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
