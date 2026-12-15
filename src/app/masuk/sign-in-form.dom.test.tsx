import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AccountResult } from "@/lib/firebase/account";
import { toPlayerView } from "@/lib/game/player";

const fake = vi.hoisted(() => ({
  signInWithEmail: vi.fn(),
  signInWithGoogle: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  deps: { auth: { currentUser: null as unknown } },
  auth: { uid: "guest-1", isGuest: true, ready: true, getIdToken: async () => "token-1" },
  player: { player: null as unknown, loading: false, error: false },
}));

vi.mock("@/lib/firebase/account", () => ({
  signInWithEmail: fake.signInWithEmail,
  signInWithGoogle: fake.signInWithGoogle,
  useAccountDeps: () => fake.deps,
}));
vi.mock("@/lib/firebase/auth-provider", () => ({ useAuth: () => fake.auth }));
vi.mock("@/lib/firebase/use-player", () => ({ usePlayer: () => fake.player }));
vi.mock("@/lib/theme/theme-provider", () => ({
  useTheme: () => ({ pref: "auto", resolved: { theme: "fajar", variant: "day" }, setPref: () => {} }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: fake.push, replace: fake.replace }) }));

import { MapScreen } from "@/app/main/map-screen";
import { SignInForm } from "./sign-in-form";

beforeEach(() => {
  fake.signInWithEmail.mockReset();
  fake.signInWithGoogle.mockReset();
  fake.push.mockReset();
  fake.replace.mockReset();
  fake.deps = { auth: { currentUser: { isAnonymous: true } } };
  fake.auth = { uid: "guest-1", isGuest: true, ready: true, getIdToken: async () => "token-1" };
  fake.player = { player: { ...toPlayerView(undefined, true), completedIds: [1] }, loading: false, error: false };
  sessionStorage.clear();
});

afterEach(() => cleanup());

async function signIn(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Email"), "a@b.id");
  await user.type(screen.getByLabelText("Password"), "rahasia123");
  await user.click(screen.getByRole("button", { name: "Masuk" }));
}

/** After sign-in the same uid in the fakes plays the account: registered, with a nickname. */
function becomeMember() {
  fake.auth = { uid: "member-1", isGuest: false, ready: true, getIdToken: async () => "token-2" };
  fake.player = {
    player: { ...toPlayerView({ nickname: "Hamba" }, false), completedIds: [1, 2] },
    loading: false,
    error: false,
  };
}

describe("SignInForm", () => {
  it("masuk: success with merge shows the merge toast on /main", async () => {
    fake.signInWithEmail.mockResolvedValue({ kind: "merged" } satisfies AccountResult);
    const user = userEvent.setup();
    render(<SignInForm />);
    await signIn(user);
    expect(fake.signInWithEmail).toHaveBeenCalledWith({ email: "a@b.id", password: "rahasia123" }, fake.deps);
    await waitFor(() => expect(fake.push).toHaveBeenCalledWith("/main"));
    cleanup();

    becomeMember();
    render(<MapScreen />);
    const toast = (await screen.findByText("Progres tamu digabung ke akunmu")).closest("[role=status]");
    expect(toast).not.toBeNull();

    // Shown once: coming back to the map later does not show it again.
    cleanup();
    render(<MapScreen />);
    expect(screen.queryByText("Progres tamu digabung ke akunmu")).toBeNull();
  });

  it("shows the merge toast under Strict Mode, whose extra effect cleanup and re-run must not lose it", async () => {
    fake.signInWithEmail.mockResolvedValue({ kind: "merged" } satisfies AccountResult);
    const user = userEvent.setup();
    render(<SignInForm />);
    await signIn(user);
    await waitFor(() => expect(fake.push).toHaveBeenCalledWith("/main"));
    cleanup();

    becomeMember();
    render(
      <StrictMode>
        <MapScreen />
      </StrictMode>,
    );
    expect(await screen.findByText("Progres tamu digabung ke akunmu")).toBeTruthy();
  });

  it("goes to /main without a toast when nothing was merged", async () => {
    fake.signInWithEmail.mockResolvedValue({ kind: "ok" } satisfies AccountResult);
    const user = userEvent.setup();
    render(<SignInForm />);
    await signIn(user);
    await waitFor(() => expect(fake.push).toHaveBeenCalledWith("/main"));
    cleanup();
    becomeMember();
    render(<MapScreen />);
    expect(screen.queryByText("Progres tamu digabung ke akunmu")).toBeNull();
  });

  it("a failed merge after signing in goes to /main with an error toast", async () => {
    fake.signInWithEmail.mockImplementation(async () => {
      fake.deps.auth.currentUser = { isAnonymous: false }; // signed in, then the merge failed
      return { kind: "error", message: "Kamu sudah masuk, tapi progres tamu belum berhasil digabung." } satisfies AccountResult;
    });
    const user = userEvent.setup();
    render(<SignInForm />);
    await signIn(user);
    await waitFor(() => expect(fake.push).toHaveBeenCalledWith("/main"));
    cleanup();
    becomeMember();
    render(<MapScreen />);
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Kamu sudah masuk, tapi progres tamu belum berhasil digabung.",
    );
  });

  it("shows a wrong password under the password field and stays as a guest", async () => {
    fake.signInWithEmail.mockResolvedValue({ kind: "error", message: "Email atau password salah." } satisfies AccountResult);
    const user = userEvent.setup();
    render(<SignInForm />);
    await signIn(user);
    const password = screen.getByLabelText("Password");
    await waitFor(() => expect(password.getAttribute("aria-invalid")).toBe("true"));
    expect(screen.getByRole("alert").textContent).toBe("Email atau password salah.");
    expect(document.activeElement).toBe(password);
    expect(fake.push).not.toHaveBeenCalled();
  });

  it("a new Google account goes to /lengkapi-profil", async () => {
    fake.signInWithGoogle.mockResolvedValue({ kind: "needs-nickname" } satisfies AccountResult);
    const user = userEvent.setup();
    render(<SignInForm />);
    await user.click(screen.getByRole("button", { name: "Masuk dengan Google" }));
    expect(fake.signInWithGoogle).toHaveBeenCalledWith(fake.deps);
    await waitFor(() => expect(fake.push).toHaveBeenCalledWith("/lengkapi-profil"));
  });

  it("links to forgot password and to register", () => {
    render(<SignInForm />);
    expect(screen.getByRole("link", { name: "Lupa password?" }).getAttribute("href")).toBe("/lupa-password");
    expect(screen.getByRole("link", { name: "Belum punya akun? Daftar" }).getAttribute("href")).toBe("/daftar");
  });

  it("sends a registered player to /profil", () => {
    becomeMember();
    render(<SignInForm />);
    expect(fake.replace).toHaveBeenCalledWith("/profil");
    expect(screen.getByRole("status").textContent).toBe("Membuka akunmu…");
    expect(screen.queryByRole("button", { name: "Masuk" })).toBeNull();
  });

  it("sends a registered player whose profile failed to load to /profil, which shows the load error", () => {
    fake.auth = { uid: "member-1", isGuest: false, ready: true, getIdToken: async () => "token-2" };
    fake.player = { player: null, loading: false, error: true };
    render(<SignInForm />);
    expect(fake.replace).toHaveBeenCalledWith("/profil");
  });
});
