import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ThemeContext, type ThemeContextValue } from "@/lib/theme/theme-provider";
import type { ThemePref } from "@/lib/theme/resolve";

// The real save hook runs; only its dependencies are faked. usePlayer must never be called (no Firestore on home).
const fake = vi.hoisted(() => ({
  auth: { uid: "member-1" as string | null, isGuest: false, getIdToken: async () => "token-member-1" },
  apiPost: vi.fn(),
  usePlayer: vi.fn(),
}));
vi.mock("@/lib/firebase/auth-provider", () => ({ useAuth: () => fake.auth }));
vi.mock("@/lib/api/client", () => ({ apiPost: fake.apiPost }));
vi.mock("@/lib/firebase/use-player", () => ({ usePlayer: fake.usePlayer }));

import { ThemePicker } from "./theme-picker";

function renderPicker(pref: ThemePref = "auto") {
  fake.apiPost.mockReset();
  fake.apiPost.mockResolvedValue({ ok: true, data: {} });
  fake.usePlayer.mockReset();
  const setPref = vi.fn();
  const value: ThemeContextValue = { pref, resolved: { theme: "fajar", variant: "day" }, setPref };
  const view = render(
    <ThemeContext.Provider value={value}>
      <ThemePicker />
    </ThemeContext.Provider>,
  );
  return { setPref, value, view };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("ThemePicker", () => {
  it("offers the four choices as a radio group with the current one checked", () => {
    renderPicker("auto");
    expect(screen.getByRole("radiogroup")).toBeTruthy();
    const names = screen.getAllByRole("radio").map((r) => r.textContent);
    expect(names).toEqual([
      expect.stringContaining("Otomatis"),
      expect.stringContaining("Langit Fajar"),
      expect.stringContaining("Malam Berbintang"),
      expect.stringContaining("Arcade Pixel"),
    ]);
    expect(screen.getByRole("radio", { name: /Otomatis/ }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("radio", { name: /Arcade Pixel/ }).getAttribute("aria-checked")).toBe("false");
  });

  it("choosing Arcade Pixel calls setPref and marks that radio checked", async () => {
    const user = userEvent.setup();
    const { setPref, value, view } = renderPicker("auto");
    await user.click(screen.getByRole("radio", { name: /Arcade Pixel/ }));
    expect(setPref).toHaveBeenCalledWith("arcade");

    // The provider would now report the new preference.
    view.rerender(
      <ThemeContext.Provider value={{ ...value, pref: "arcade" }}>
        <ThemePicker />
      </ThemeContext.Provider>,
    );
    expect(screen.getByRole("radio", { name: /Arcade Pixel/ }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("radio", { name: /Otomatis/ }).getAttribute("aria-checked")).toBe("false");
  });

  it("moves the choice with arrow keys like a native radio group", async () => {
    const user = userEvent.setup();
    const { setPref } = renderPicker("auto");
    screen.getByRole("radio", { name: /Otomatis/ }).focus();
    await user.keyboard("{ArrowRight}");
    expect(setPref).toHaveBeenLastCalledWith("fajar");
    await user.keyboard("{ArrowLeft}");
    expect(setPref).toHaveBeenLastCalledWith("auto");
    await user.keyboard("{ArrowLeft}");
    expect(setPref).toHaveBeenLastCalledWith("arcade"); // wraps around
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: /Arcade Pixel/ }));
  });

  it("after setPref, saves the last choice to a registered player's account once the picks settle", async () => {
    vi.useFakeTimers();
    const { setPref } = renderPicker("auto");
    fireEvent.click(screen.getByRole("radio", { name: /Malam Berbintang/ }));
    expect(setPref).toHaveBeenCalledWith("malam");
    fireEvent.keyDown(screen.getByRole("radio", { name: /Otomatis/ }), { key: "ArrowRight" });
    expect(setPref).toHaveBeenLastCalledWith("fajar");
    expect(fake.apiPost).not.toHaveBeenCalled(); // debounced

    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(fake.apiPost).toHaveBeenCalledTimes(1);
    expect(fake.apiPost).toHaveBeenCalledWith("/api/profile/settings", { theme: "fajar" }, "token-member-1");
  });

  it("does not call usePlayer, so the static home page loads no Firestore", () => {
    renderPicker("auto");
    fireEvent.click(screen.getByRole("radio", { name: /Arcade Pixel/ }));
    expect(fake.usePlayer).not.toHaveBeenCalled();
  });
});
