import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ThemeContext, type ThemeContextValue } from "@/lib/theme/theme-provider";
import type { ThemePref } from "@/lib/theme/resolve";

const accountTheme = vi.hoisted(() => ({ onChange: vi.fn() }));
vi.mock("@/lib/theme/use-account-theme", () => ({ useAccountTheme: () => accountTheme }));

import { ThemePicker } from "./theme-picker";

function renderPicker(pref: ThemePref = "auto") {
  accountTheme.onChange.mockReset();
  const setPref = vi.fn();
  const value: ThemeContextValue = { pref, resolved: { theme: "fajar", variant: "day" }, setPref };
  const view = render(
    <ThemeContext.Provider value={value}>
      <ThemePicker />
    </ThemeContext.Provider>,
  );
  return { setPref, value, view };
}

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

  it("after setPref, hands the choice to the account theme (saved to the account for registered players)", async () => {
    const user = userEvent.setup();
    const { setPref } = renderPicker("auto");
    await user.click(screen.getByRole("radio", { name: /Malam Berbintang/ }));
    expect(accountTheme.onChange).toHaveBeenCalledWith("malam");
    expect(setPref.mock.invocationCallOrder[0]).toBeLessThan(accountTheme.onChange.mock.invocationCallOrder[0]);

    screen.getByRole("radio", { name: /Otomatis/ }).focus();
    await user.keyboard("{ArrowRight}");
    expect(accountTheme.onChange).toHaveBeenLastCalledWith("fajar");
  });
});
