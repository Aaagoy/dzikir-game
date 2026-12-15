import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LeaderboardRow } from "./leaderboard-row";

afterEach(() => cleanup());

const props = { rank: 2, nickname: "Zahra", shownStreak: 4, totalReadings: 120 } as const;

describe("LeaderboardRow", () => {
  it("announces the top 3 when the streak is live", () => {
    render(<ol><LeaderboardRow {...props} variant="top" /></ol>);
    expect(screen.getByText("Peringkat 2, tiga teratas")).toBeTruthy();
  });

  it("does not call a 0 streak one of the top 3", () => {
    render(<ol><LeaderboardRow {...props} shownStreak={0} variant="top" /></ol>);
    expect(screen.getByText("Peringkat 2")).toBeTruthy();
    expect(screen.queryByText(/tiga teratas/)).toBeNull();
  });

  it("the own row in the top 3 keeps the top label", () => {
    render(<ol><LeaderboardRow {...props} variant="me" /></ol>);
    expect(screen.getByText("Peringkat 2, tiga teratas")).toBeTruthy();
    expect(screen.getByText("Kamu")).toBeTruthy();
  });
});
