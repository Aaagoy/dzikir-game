import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({ auth: {} as Record<string, unknown> }));

vi.mock("@/lib/firebase/auth-provider", () => ({ useAuth: () => fake.auth }));

import { HomeAccountLinks } from "./home-account-links";

afterEach(() => cleanup());

function links() {
  return screen.queryAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")]);
}

describe("HomeAccountLinks", () => {
  it("a guest gets Masuk and Daftar", () => {
    fake.auth = { uid: "g", isGuest: true, ready: true };
    render(<HomeAccountLinks />);
    expect(links()).toEqual([
      ["Masuk", "/masuk"],
      ["Daftar", "/daftar"],
    ]);
  });

  it("a registered player gets Profil instead", () => {
    fake.auth = { uid: "m", isGuest: false, ready: true };
    render(<HomeAccountLinks />);
    expect(links()).toEqual([["Profil", "/profil"]]);
  });

  it("shows Masuk and Daftar at once, before the guest sign-in has answered", () => {
    fake.auth = { uid: null, isGuest: true, ready: false };
    render(<HomeAccountLinks />);
    expect(links()).toEqual([
      ["Masuk", "/masuk"],
      ["Daftar", "/daftar"],
    ]);
  });
});
