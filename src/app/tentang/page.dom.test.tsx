import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LEVELS } from "@/content/levels";

vi.mock("@/lib/firebase/auth-provider", () => ({ useAuth: () => ({ uid: "g", isGuest: true, ready: true }) }));

import AboutPage from "./page";

afterEach(cleanup);

describe("/tentang", () => {
  it("lists all 20 levels by chapter with their title and references from levels.ts", () => {
    render(<AboutPage />);
    for (const chapter of [1, 2, 3, 4] as const) {
      const section = screen.getByRole("region", { name: new RegExp(`^Bab ${chapter} · `) });
      const items = within(section).getAllByRole("listitem");
      const levels = LEVELS.filter((l) => l.chapter === chapter);
      expect(items).toHaveLength(levels.length);
      levels.forEach((level, i) => {
        expect(items[i].textContent).toContain(`Lv ${level.id} · ${level.title}`);
        for (const ref of level.funfact.references) expect(items[i].textContent).toContain(ref);
      });
    }
  });

  it("names the sources, the model licence, and links them", () => {
    render(<AboutPage />);
    expect(screen.getByRole("link", { name: /ChatHPT/ }).getAttribute("href")).toBe("https://hpt.muhammadiyah.or.id");
    expect(screen.getByRole("link", { name: /Tilawa/ }).getAttribute("href")).toBe("https://github.com/yazinsai/tilawa");
    expect(screen.getByText(/NPL-1\.2/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Tentang" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: /Privasi/ }).getAttribute("href")).toBe("/privasi");
  });

  it("has no exclamation marks", () => {
    const { container } = render(<AboutPage />);
    expect(container.textContent).not.toContain("!");
  });
});
