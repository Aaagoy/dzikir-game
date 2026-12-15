import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({ auth: {} as Record<string, unknown> }));

vi.mock("@/lib/firebase/auth-provider", () => ({ useAuth: () => fake.auth }));

import { SiteNav } from "./site-nav";

afterEach(() => cleanup());

function links() {
  const nav = screen.getByRole("navigation", { name: "Navigasi utama" });
  return within(nav)
    .getAllByRole("link")
    .map((a) => [a.textContent, a.getAttribute("href")]);
}

describe("SiteNav", () => {
  it("a registered player gets Profil", () => {
    fake.auth = { uid: "m", isGuest: false, ready: true };
    render(<SiteNav current="map" />);
    expect(links()).toEqual([
      ["Peta", "/main"],
      ["Leaderboard", "/leaderboard"],
      ["Profil", "/profil"],
      ["Tentang", "/tentang"],
    ]);
  });

  it("a guest gets Daftar instead of Profil", () => {
    fake.auth = { uid: "g", isGuest: true, ready: true };
    render(<SiteNav current="map" />);
    expect(links()).toEqual([
      ["Peta", "/main"],
      ["Leaderboard", "/leaderboard"],
      ["Daftar", "/daftar"],
      ["Tentang", "/tentang"],
    ]);
  });

  it("holds the account slot until auth is known", () => {
    fake.auth = { uid: null, isGuest: true, ready: false };
    render(<SiteNav current="map" />);
    expect(links().map(([label]) => label)).toEqual(["Peta", "Leaderboard", "Tentang"]);
  });

  it("marks the current page", () => {
    fake.auth = { uid: "m", isGuest: false, ready: true };
    render(<SiteNav current="leaderboard" />);
    expect(screen.getByRole("link", { name: "Leaderboard" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Peta" }).getAttribute("aria-current")).toBeNull();
  });

  it("marks Tentang on the about page", () => {
    fake.auth = { uid: "g", isGuest: true, ready: true };
    render(<SiteNav current="about" />);
    expect(screen.getByRole("link", { name: "Tentang" }).getAttribute("aria-current")).toBe("page");
  });
});
