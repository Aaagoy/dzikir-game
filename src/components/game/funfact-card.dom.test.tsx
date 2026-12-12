import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { getLevel } from "@/content/levels";
import type { Level } from "@/content/types";
import { FunfactCard } from "./funfact-card";

function level(id: number): Level {
  const found = getLevel(id);
  if (!found) throw new Error(`no level ${id}`);
  return found;
}

describe("FunfactCard", () => {
  it("shows the title, the virtue and every reference", () => {
    const lv1 = level(1);
    render(<FunfactCard level={lv1} />);
    expect(screen.getByRole("heading", { name: new RegExp(lv1.title) })).toBeTruthy();
    expect(screen.getByText(lv1.funfact.body)).toBeTruthy();
    for (const ref of lv1.funfact.references) expect(screen.getByText(ref)).toBeTruthy();
  });

  it("shows the game-only note for a level whose target is set by the game", () => {
    const gameOnly = level(13);
    expect(gameOnly.targetIsGameOnly).toBe(true);
    render(<FunfactCard level={gameOnly} />);
    expect(screen.getByText(gameOnly.funfact.note!)).toBeTruthy();
  });

  it("shows no note for a level whose count comes from the hadith", () => {
    render(<FunfactCard level={level(1)} />);
    expect(screen.queryByText(/hanya target di game ini/)).toBeNull();
  });

  it("calls onRetry when Ulangi is clicked", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(<FunfactCard level={level(1)} onRetry={onRetry} onNext={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Ulangi" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("has no Level berikutnya button without onNext", () => {
    render(<FunfactCard level={level(1)} onRetry={() => {}} />);
    expect(screen.queryByRole("button", { name: "Level berikutnya" })).toBeNull();
  });

  it("calls onNext when Level berikutnya is clicked", async () => {
    const user = userEvent.setup();
    const onNext = vi.fn();
    render(<FunfactCard level={level(1)} onNext={onNext} />);
    await user.click(screen.getByRole("button", { name: "Level berikutnya" }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });
});
