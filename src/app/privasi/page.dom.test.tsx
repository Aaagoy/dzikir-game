import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import PrivacyPage from "./page";

afterEach(cleanup);

describe("/privasi", () => {
  it("says what is stored, what is not, what stays in the browser, and how to delete the account", () => {
    render(<PrivacyPage />);
    for (const heading of [
      "Yang tidak pernah dikirim atau disimpan",
      "Yang disimpan di server",
      "Yang disimpan di browser ini",
      "Menghapus akun",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name: heading })).toBeTruthy();
    }
    expect(screen.getByText(/jariyah:theme/)).toBeTruthy();
    expect(screen.getByText(/jariyah:sound/)).toBeTruthy();
  });

  it("does not list the IP address as never sent: it is sent, and only not stored", () => {
    render(<PrivacyPage />);
    const never = screen.getByRole("region", { name: "Yang tidak pernah dikirim atau disimpan" });
    const list = never.querySelector("ul");
    expect(list?.textContent).not.toMatch(/IP/);
    expect(never.textContent).toMatch(/Alamat IP-mu ikut terkirim/);
    expect(never.textContent).toMatch(/Jariyah tidak\s+menyimpannya/);
  });

  it("has no exclamation marks", () => {
    const { container } = render(<PrivacyPage />);
    expect(container.textContent).not.toContain("!");
  });
});
