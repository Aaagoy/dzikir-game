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

  it("lists exactly the public leaderboard fields, keyed by the player code, with no time of day", () => {
    render(<PrivacyPage />);
    const heading = screen.getByRole("heading", { level: 3, name: "Leaderboard, bisa dibaca siapa saja" });
    const text = heading.nextElementSibling?.textContent ?? "";
    expect(text).toMatch(
      /^Nickname, streak sekarang dan terbaik, total bacaan, tanggal terakhir aktif, dan tanggal streak dimulai\./,
    );
    expect(text).toMatch(/kode pemain acakmu \(uid\)/);
    expect(text).not.toMatch(/jam|waktu|terakhir diubah/i);
  });

  it("has no exclamation marks", () => {
    const { container } = render(<PrivacyPage />);
    expect(container.textContent).not.toContain("!");
  });
});
