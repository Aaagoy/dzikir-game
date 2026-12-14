import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ResetResult } from "@/lib/firebase/password-reset";

const fake = vi.hoisted(() => ({ sendReset: vi.fn(), deps: { auth: {}, fns: {} } }));

vi.mock("@/lib/firebase/password-reset", () => ({ sendReset: fake.sendReset, useResetDeps: () => fake.deps }));

import { ResetForm } from "./reset-form";

beforeEach(() => fake.sendReset.mockReset());
afterEach(() => cleanup());

describe("ResetForm", () => {
  it("lupa-password: shows the neutral message", async () => {
    fake.sendReset.mockResolvedValue({
      kind: "ok",
      message: "Kalau email itu terdaftar, tautan reset sudah dikirim.",
    } satisfies ResetResult);
    const user = userEvent.setup();
    render(<ResetForm />);
    await user.type(screen.getByLabelText("Email"), "a@b.id");
    await user.click(screen.getByRole("button", { name: "Kirim tautan reset" }));
    expect(fake.sendReset).toHaveBeenCalledWith("a@b.id", fake.deps);
    expect((await screen.findByRole("status")).textContent).toContain(
      "Kalau email itu terdaftar, tautan reset sudah dikirim.",
    );
  });

  it("shows an error under the email field", async () => {
    fake.sendReset.mockResolvedValue({ kind: "error", message: "Format email tidak valid." } satisfies ResetResult);
    const user = userEvent.setup();
    render(<ResetForm />);
    await user.type(screen.getByLabelText("Email"), "bukan-email");
    await user.click(screen.getByRole("button", { name: "Kirim tautan reset" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Format email tidak valid.");
    expect(document.activeElement).toBe(screen.getByLabelText("Email"));
  });

  it("asks for an email before sending", async () => {
    const user = userEvent.setup();
    render(<ResetForm />);
    await user.click(screen.getByRole("button", { name: "Kirim tautan reset" }));
    expect(screen.getByRole("alert").textContent).toBe("Isi email dulu.");
    expect(fake.sendReset).not.toHaveBeenCalled();
  });
});
