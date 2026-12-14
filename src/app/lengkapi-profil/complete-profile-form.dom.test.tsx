import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toPlayerView } from "@/lib/game/player";

const fake = vi.hoisted(() => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  auth: { uid: "member-1", isGuest: false, ready: true, getIdToken: async () => "token-1" },
  player: { player: null as unknown, loading: false, error: false },
}));

vi.mock("@/lib/api/client", () => ({ apiGet: fake.apiGet, apiPost: fake.apiPost }));
vi.mock("@/lib/firebase/auth-provider", () => ({ useAuth: () => fake.auth }));
vi.mock("@/lib/firebase/use-player", () => ({ usePlayer: () => fake.player }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: fake.push, replace: fake.replace }) }));

import { CompleteProfile } from "./complete-profile-form";

beforeEach(() => {
  fake.apiGet.mockReset().mockResolvedValue({ ok: true, data: { available: true } });
  fake.apiPost.mockReset();
  fake.push.mockReset();
  fake.replace.mockReset();
  fake.auth = { uid: "member-1", isGuest: false, ready: true, getIdToken: async () => "token-1" };
  fake.player = { player: toPlayerView(undefined, false), loading: false, error: false };
});

afterEach(() => cleanup());

describe("CompleteProfile", () => {
  it("registers the nickname, then goes to /main", async () => {
    fake.apiPost.mockResolvedValue({ ok: true, data: { nickname: "Hamba" } });
    const user = userEvent.setup();
    render(<CompleteProfile />);
    await user.type(screen.getByLabelText("Nickname"), "Hamba");
    await user.click(screen.getByRole("button", { name: "Simpan nickname" }));
    expect(fake.apiPost).toHaveBeenCalledWith("/api/account/register", { nickname: "Hamba" }, "token-1");
    await waitFor(() => expect(fake.push).toHaveBeenCalledWith("/main"));
  });

  it("shows a taken nickname under the field and keeps it", async () => {
    fake.apiPost.mockResolvedValue({
      ok: false,
      error: { code: "NICKNAME_TAKEN", message: "Nickname ini sudah dipakai. Coba yang lain." },
    });
    const user = userEvent.setup();
    render(<CompleteProfile />);
    await user.type(screen.getByLabelText("Nickname"), "Hamba");
    await user.click(screen.getByRole("button", { name: "Simpan nickname" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Nickname ini sudah dipakai. Coba yang lain.");
    expect((screen.getByLabelText("Nickname") as HTMLInputElement).value).toBe("Hamba");
    expect(fake.push).not.toHaveBeenCalled();
  });

  it("sends a guest to /daftar and a player with a nickname to /main", () => {
    fake.auth = { ...fake.auth, isGuest: true };
    fake.player = { player: toPlayerView(undefined, true), loading: false, error: false };
    const view = render(<CompleteProfile />);
    expect(fake.replace).toHaveBeenCalledWith("/daftar");
    view.unmount();

    fake.replace.mockReset();
    fake.auth = { ...fake.auth, isGuest: false };
    fake.player = { player: toPlayerView({ nickname: "Hamba" }, false), loading: false, error: false };
    render(<CompleteProfile />);
    expect(fake.replace).toHaveBeenCalledWith("/main");
  });
});
