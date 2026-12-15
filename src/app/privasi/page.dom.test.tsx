import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import PrivacyPage from "./page";

afterEach(cleanup);

describe("/privasi", () => {
  it("says what is stored, what is shown, what is not collected, where, on the device, and how to delete the account", () => {
    render(<PrivacyPage />);
    for (const heading of [
      "Suara dan bacaanmu",
      "Data yang kami simpan",
      "Yang bisa dilihat orang lain",
      "Yang tidak kami kumpulkan",
      "Tempat data disimpan",
      "Yang disimpan di perangkatmu",
      "Menghapus akun",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name: heading })).toBeTruthy();
    }
  });

  it("names no technology, provider, or storage key", () => {
    const { container } = render(<PrivacyPage />);
    expect(container.textContent).not.toMatch(
      /firebase|firestore|vercel|google cloud|next\.?js|tilawa|onnx|cache storage|localstorage|sessionstorage|jariyah:|uid\b/i,
    );
  });

  it("does not claim the IP address is never sent: it is sent, and only not stored", () => {
    render(<PrivacyPage />);
    const where = screen.getByRole("region", { name: "Tempat data disimpan" });
    expect(where.textContent).toMatch(/alamat IP-mu ikut terkirim/);
    expect(where.textContent).toMatch(/Jariyah tidak menyimpannya/);
    const notCollected = screen.getByRole("region", { name: "Yang tidak kami kumpulkan" });
    expect(notCollected.textContent).not.toMatch(/IP/);
  });

  it("lists exactly the public leaderboard fields, with no time of day", () => {
    render(<PrivacyPage />);
    const shown = screen.getByRole("region", { name: "Yang bisa dilihat orang lain" });
    const text = shown.querySelector("p")?.textContent ?? "";
    expect(text).toMatch(
      /Isinya nickname, streak sekarang dan terbaik, total bacaan, tanggal terakhir\s+aktif, dan tanggal streak dimulai\./,
    );
    expect(text).not.toMatch(/jam|waktu|terakhir diubah/i);
  });

  it("has no exclamation marks", () => {
    const { container } = render(<PrivacyPage />);
    expect(container.textContent).not.toContain("!");
  });
});
