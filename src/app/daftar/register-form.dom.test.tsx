import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AccountResult } from "@/lib/firebase/account";
import { toPlayerView } from "@/lib/game/player";

const fake = vi.hoisted(() => ({
  registerWithEmail: vi.fn(),
  registerWithGoogle: vi.fn(),
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  deps: { auth: { currentUser: null as unknown } },
  auth: { uid: "guest-1", isGuest: true, ready: true, getIdToken: async () => "token-1" },
  player: { player: null as unknown, loading: false, error: false },
}));

vi.mock("@/lib/firebase/account", () => ({
  registerWithEmail: fake.registerWithEmail,
  registerWithGoogle: fake.registerWithGoogle,
  useAccountDeps: () => fake.deps,
  MIN_PASSWORD_LENGTH: 8,
}));
vi.mock("@/lib/api/client", () => ({ apiGet: fake.apiGet, apiPost: fake.apiPost }));
vi.mock("@/lib/firebase/auth-provider", () => ({ useAuth: () => fake.auth }));
vi.mock("@/lib/firebase/use-player", () => ({ usePlayer: () => fake.player }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: fake.push, replace: fake.replace }) }));

import { RegisterForm } from "./register-form";

beforeEach(() => {
  fake.registerWithEmail.mockReset();
  fake.registerWithGoogle.mockReset();
  fake.apiGet.mockReset().mockResolvedValue({ ok: true, data: { available: true } });
  fake.apiPost.mockReset();
  fake.push.mockReset();
  fake.replace.mockReset();
  fake.deps = { auth: { currentUser: { isAnonymous: true } } };
  fake.auth = { uid: "guest-1", isGuest: true, ready: true, getIdToken: async () => "token-1" };
  fake.player = { player: toPlayerView(undefined, true), loading: false, error: false };
  sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>, values = { nickname: "Hamba Allah", email: "a@b.id", password: "rahasia123" }) {
  await user.type(screen.getByLabelText("Nickname"), values.nickname);
  await user.type(screen.getByLabelText("Email"), values.email);
  await user.type(screen.getByLabelText("Password"), values.password);
  await user.click(screen.getByRole("button", { name: "Daftar" }));
}

describe("RegisterForm", () => {
  it("daftar: shows NICKNAME_TAKEN inline and keeps input", async () => {
    fake.registerWithEmail.mockResolvedValue({
      kind: "needs-nickname",
      message: "Nickname ini sudah dipakai. Coba yang lain.",
    } satisfies AccountResult);
    const user = userEvent.setup();
    render(<RegisterForm />);
    await fillAndSubmit(user);

    const nickname = await screen.findByLabelText("Nickname");
    await waitFor(() => expect(nickname.getAttribute("aria-invalid")).toBe("true"));
    const errorId = nickname.getAttribute("aria-describedby")!.split(" ")[0];
    const error = document.getElementById(errorId)!;
    expect(error.textContent).toBe("Nickname ini sudah dipakai. Coba yang lain.");
    expect(error.getAttribute("role")).toBe("alert");
    expect((nickname as HTMLInputElement).value).toBe("Hamba Allah");
    expect(document.activeElement).toBe(nickname);
    expect(fake.registerWithEmail).toHaveBeenCalledWith(
      { nickname: "Hamba Allah", email: "a@b.id", password: "rahasia123" },
      fake.deps,
    );
    expect(fake.push).not.toHaveBeenCalled();
    // The account is linked now: it is not sent to /profil, and a new nickname goes straight to register.
    expect(fake.replace).not.toHaveBeenCalled();

    fake.apiPost.mockResolvedValue({ ok: true, data: { nickname: "Hamba Allah 2" } });
    await user.type(nickname, " 2");
    await user.click(screen.getByRole("button", { name: "Simpan nickname" }));
    await waitFor(() => expect(fake.push).toHaveBeenCalledWith("/main"));
    expect(fake.apiPost).toHaveBeenCalledWith("/api/account/register", { nickname: "Hamba Allah 2" }, "token-1");
  });

  it("daftar: needs-nickname routes to /lengkapi-profil", async () => {
    fake.registerWithEmail.mockResolvedValue({ kind: "needs-nickname" } satisfies AccountResult);
    const user = userEvent.setup();
    render(<RegisterForm />);
    await fillAndSubmit(user);
    await waitFor(() => expect(fake.push).toHaveBeenCalledWith("/lengkapi-profil"));
  });

  it("goes to /main after a successful registration", async () => {
    fake.registerWithEmail.mockResolvedValue({ kind: "ok" } satisfies AccountResult);
    const user = userEvent.setup();
    render(<RegisterForm />);
    await fillAndSubmit(user);
    await waitFor(() => expect(fake.push).toHaveBeenCalledWith("/main"));
  });

  it("loading button keeps focus (aria-disabled)", async () => {
    let resolve!: (r: AccountResult) => void;
    fake.registerWithEmail.mockReturnValue(new Promise<AccountResult>((r) => (resolve = r)));
    const user = userEvent.setup();
    render(<RegisterForm />);
    await fillAndSubmit(user);

    const button = screen.getByRole("button", { name: "Daftar" });
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect((button as HTMLButtonElement).disabled).toBe(false);
    expect(document.activeElement).toBe(button);

    // A second tap, or Enter in a field, while loading does not start a second registration.
    await user.click(button);
    await user.type(screen.getByLabelText("Password"), "{Enter}");
    expect(fake.registerWithEmail).toHaveBeenCalledTimes(1);

    // A failure that keeps the form ends the loading state; the button keeps its focus throughout.
    await act(async () => resolve({ kind: "error", message: "Tidak ada koneksi. Coba lagi." }));
    expect(button.getAttribute("aria-disabled")).toBeNull();
    expect(screen.getByRole("alert").textContent).toBe("Tidak ada koneksi. Coba lagi.");
  });

  it("checks the fields before sending and focuses the first invalid one", async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);
    await user.type(screen.getByLabelText("Nickname"), "Hamba Allah");
    await user.type(screen.getByLabelText("Password"), "pendek");
    await user.click(screen.getByRole("button", { name: "Daftar" }));

    const email = screen.getByLabelText("Email");
    expect(document.activeElement).toBe(email);
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("Isi email dulu.")).toBeTruthy();
    expect(screen.getByText("Password minimal 8 karakter.")).toBeTruthy();
    expect(fake.registerWithEmail).not.toHaveBeenCalled();
  });

  it("Google needs only the nickname", async () => {
    fake.registerWithGoogle.mockResolvedValue({ kind: "ok" } satisfies AccountResult);
    const user = userEvent.setup();
    render(<RegisterForm />);
    await user.click(screen.getByRole("button", { name: "Daftar dengan Google" }));
    expect(document.activeElement).toBe(screen.getByLabelText("Nickname"));
    expect(screen.getByRole("alert").textContent).toBe("Isi nickname dulu.");
    expect(fake.registerWithGoogle).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Nickname"), "Hamba Allah");
    await user.click(screen.getByRole("button", { name: "Daftar dengan Google" }));
    expect(fake.registerWithGoogle).toHaveBeenCalledWith({ nickname: "Hamba Allah" }, fake.deps);
    await waitFor(() => expect(fake.push).toHaveBeenCalledWith("/main"));
  });

  it("checks nickname availability after 400 ms, as information only, ignoring stale answers", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let answerFirst!: (r: unknown) => void;
    fake.apiGet
      .mockReturnValueOnce(new Promise((r) => (answerFirst = r)))
      .mockResolvedValueOnce({ ok: true, data: { available: false, reason: "TAKEN" } });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<RegisterForm />);

    await user.type(screen.getByLabelText("Nickname"), "Hamba");
    expect(fake.apiGet).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTime(400));
    expect(fake.apiGet).toHaveBeenCalledWith("/api/nicknames/check?n=Hamba", "token-1");

    await user.type(screen.getByLabelText("Nickname"), "2");
    await act(async () => vi.advanceTimersByTime(400));
    expect(fake.apiGet).toHaveBeenLastCalledWith("/api/nicknames/check?n=Hamba2", "token-1");
    await screen.findByText("Nickname ini sudah dipakai. Coba yang lain.");

    // The first (stale) answer arrives late and is ignored.
    await act(async () => answerFirst({ ok: true, data: { available: true } }));
    expect(screen.queryByText("Nickname tersedia.")).toBeNull();
    expect(screen.getByText("Nickname ini sudah dipakai. Coba yang lain.")).toBeTruthy();

    // Information only: submit still goes ahead.
    fake.registerWithEmail.mockResolvedValue({ kind: "ok" } satisfies AccountResult);
    await user.type(screen.getByLabelText("Email"), "a@b.id");
    await user.type(screen.getByLabelText("Password"), "rahasia123");
    await user.click(screen.getByRole("button", { name: "Daftar" }));
    expect(fake.registerWithEmail).toHaveBeenCalledTimes(1);
  });

  it("sends a registered player with a nickname to /profil, and one without to /lengkapi-profil", () => {
    fake.auth = { ...fake.auth, isGuest: false };
    fake.player = { player: { ...toPlayerView(undefined, false), nickname: "Hamba" }, loading: false, error: false };
    const view = render(<RegisterForm />);
    expect(fake.replace).toHaveBeenCalledWith("/profil");
    // No form flashes before the redirect: a short loading state instead.
    expect(screen.getByRole("status").textContent).toBe("Membuka akunmu…");
    expect(screen.queryByRole("textbox")).toBeNull();
    view.unmount();

    fake.replace.mockReset();
    fake.player = { player: toPlayerView(undefined, false), loading: false, error: false };
    render(<RegisterForm />);
    expect(fake.replace).toHaveBeenCalledWith("/lengkapi-profil");
  });

  it("sends a registered player whose profile failed to load to /profil, which shows the load error", () => {
    fake.auth = { ...fake.auth, isGuest: false };
    fake.player = { player: null, loading: false, error: true };
    render(<RegisterForm />);
    expect(fake.replace).toHaveBeenCalledWith("/profil");
  });

  it("an existing account merged from /daftar shows the merge toast on /main", async () => {
    fake.registerWithEmail.mockResolvedValue({ kind: "merged" } satisfies AccountResult);
    const user = userEvent.setup();
    render(<RegisterForm />);
    await fillAndSubmit(user);
    await waitFor(() => expect(fake.push).toHaveBeenCalledWith("/main"));
    expect(sessionStorage.getItem("jariyah:account-flash")).toContain("Progres tamu digabung ke akunmu");
  });
});
