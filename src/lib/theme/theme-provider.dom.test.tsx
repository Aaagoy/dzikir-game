import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_STORAGE_KEY } from "./resolve";
import { ThemeProvider, useTheme } from "./theme-provider";

function Probe() {
  const { pref, resolved, setPref } = useTheme();
  return (
    <div>
      <p data-testid="state">{`${pref} ${resolved.theme} ${resolved.variant}`}</p>
      <button type="button" onClick={() => setPref("arcade")}>
        arcade
      </button>
    </div>
  );
}

const html = () => document.documentElement;

describe("ThemeProvider", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(new Date(2026, 11, 13, 17, 59, 30));
    localStorage.clear();
    html().removeAttribute("data-theme");
    html().removeAttribute("data-variant");
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("reads the stored preference and sets the attributes", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "malam");
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByTestId("state").textContent).toBe("malam malam night");
    expect(html().getAttribute("data-theme")).toBe("malam");
    expect(html().getAttribute("data-variant")).toBe("night");
  });

  it("setPref stores the choice and updates <html>", () => {
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    act(() => screen.getByRole("button").click());
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("arcade");
    expect(screen.getByTestId("state").textContent).toBe("arcade arcade day");
    expect(html().getAttribute("data-theme")).toBe("arcade");
    expect(html().getAttribute("data-variant")).toBe("day");
  });

  it("re-resolves every 60 seconds, so auto turns to malam after 18.00", () => {
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(html().getAttribute("data-theme")).toBe("fajar");
    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByTestId("state").textContent).toBe("auto malam night");
    expect(html().getAttribute("data-theme")).toBe("malam");
    expect(html().getAttribute("data-variant")).toBe("night");
  });
});
