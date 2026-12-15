import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { takeAccountFlash } from "@/lib/firebase/account-flash";
import { COOLDOWN_MS } from "@/lib/game/cooldown";
import { toPlayerView, type PlayerView } from "@/lib/game/player";
import { formatWibLongDate } from "@/lib/time/wib";

const fake = vi.hoisted(() => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  changePassword: vi.fn(),
  deleteAccount: vi.fn(),
  compressAvatar: vi.fn(),
  clearLeaderboardCache: vi.fn(),
  signOutToGuest: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  deps: { name: "deps" },
  auth: {} as Record<string, unknown>,
  player: { player: null as unknown, loading: false, error: false },
}));

vi.mock("@/lib/api/client", () => ({ apiGet: fake.apiGet, apiPost: fake.apiPost }));
vi.mock("@/lib/firebase/account", () => ({
  MIN_PASSWORD_LENGTH: 8,
  changePassword: fake.changePassword,
  deleteAccount: fake.deleteAccount,
  useAccountDeps: () => fake.deps,
}));
vi.mock("@/lib/firebase/auth-provider", () => ({ useAuth: () => fake.auth }));
vi.mock("@/lib/firebase/leaderboard-cache", () => ({ clearLeaderboardCache: fake.clearLeaderboardCache }));
vi.mock("@/lib/firebase/use-player", () => ({ usePlayer: () => fake.player }));
vi.mock("@/lib/profile/avatar-compress", () => ({ compressAvatar: fake.compressAvatar }));
vi.mock("@/lib/theme/theme-provider", () => ({
  useTheme: () => ({ pref: "auto", resolved: { theme: "fajar", variant: "day" }, setPref: () => {} }),
}));
vi.mock("@/lib/theme/use-account-theme", () => ({
  useApplyAccountTheme: () => {},
  useSaveAccountTheme: () => ({ onChange: () => {} }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: fake.push, replace: fake.replace }) }));

import { ProfileScreen } from "./profile-screen";

beforeAll(() => {
  const proto = HTMLDialogElement.prototype as HTMLDialogElement & Record<string, unknown>;
  if (typeof proto.showModal !== "function") {
    proto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
  }
  if (typeof proto.close !== "function") {
    proto.close = function (this: HTMLDialogElement) {
      this.removeAttribute("open");
    };
  }
});

const DAY = 24 * 60 * 60 * 1000;

function member(over: Partial<PlayerView> = {}): PlayerView {
  return { ...toPlayerView({ nickname: "Zahra" }, false), ...over };
}

function setMember(over: Partial<PlayerView> = {}, providers: string[] = ["password"]) {
  fake.auth = {
    uid: "member-1",
    isGuest: false,
    ready: true,
    providers,
    email: "zahra@contoh.test",
    getIdToken: async () => "token-1",
    signOutToGuest: fake.signOutToGuest,
  };
  fake.player = { player: member(over), loading: false, error: false };
}

beforeEach(() => {
  for (const fn of [
    fake.apiGet,
    fake.apiPost,
    fake.changePassword,
    fake.deleteAccount,
    fake.compressAvatar,
    fake.clearLeaderboardCache,
    fake.signOutToGuest,
    fake.push,
    fake.replace,
  ]) {
    fn.mockReset();
  }
  fake.apiGet.mockResolvedValue({ ok: true, data: { available: true } });
  fake.signOutToGuest.mockResolvedValue(undefined);
  sessionStorage.clear();
  setMember();
});

afterEach(() => cleanup());

describe("ProfileScreen", () => {
  it("cooldown shows the date and blocks submit", async () => {
    const changed = new Date(Date.now() - DAY);
    const avatarChanged = new Date(Date.now() - 2 * DAY);
    setMember({ nicknameChangedAt: changed, avatarChangedAt: avatarChanged });
    const user = userEvent.setup();
    render(<ProfileScreen />);

    const rename = screen.getByRole("button", { name: "Ganti nickname" });
    expect(rename.getAttribute("aria-disabled")).toBe("true");
    const note = `Bisa diganti lagi pada ${formatWibLongDate(new Date(changed.getTime() + COOLDOWN_MS))}`;
    expect(screen.getByText(note)).toBeTruthy();
    expect(rename.getAttribute("aria-describedby")).toBe(screen.getByText(note).id);

    await user.click(rename);
    expect(screen.queryByLabelText("Nickname baru")).toBeNull();
    expect(fake.apiPost).not.toHaveBeenCalled();

    const photo = screen.getByRole("button", { name: "Ganti foto" });
    expect(photo.getAttribute("aria-disabled")).toBe("true");
    expect(
      screen.getByText(`Bisa diganti lagi pada ${formatWibLongDate(new Date(avatarChanged.getTime() + COOLDOWN_MS))}`),
    ).toBeTruthy();
  });

  it("changes the nickname when allowed", async () => {
    fake.apiPost.mockResolvedValue({ ok: true, data: { nickname: "Zahra Ayu", nextChangeAt: new Date().toISOString() } });
    const user = userEvent.setup();
    render(<ProfileScreen />);

    await user.click(screen.getByRole("button", { name: "Ganti nickname" }));
    const field = screen.getByLabelText("Nickname baru") as HTMLInputElement;
    expect(field.value).toBe("Zahra"); // starts from the current nickname
    await user.clear(field);
    await user.type(field, "Zahra  Ayu");
    await user.click(screen.getByRole("button", { name: "Simpan nickname" }));

    expect(fake.apiPost).toHaveBeenCalledWith("/api/profile/nickname", { nickname: "Zahra Ayu" }, "token-1");
    expect(await screen.findByText("Nickname diganti.")).toBeTruthy();
    expect(screen.queryByLabelText("Nickname baru")).toBeNull();
    // The kept leaderboard read still has the old nickname: it is dropped, so /leaderboard reads again.
    expect(fake.clearLeaderboardCache).toHaveBeenCalledTimes(1);
  });

  it("COOLDOWN from server shows availableAt", async () => {
    // Relative to the real clock the component reads: a server lock only applies while it is still in the future.
    const availableAt = new Date(Date.now() + 3 * DAY);
    const message = `Bisa diganti lagi pada ${formatWibLongDate(availableAt)}.`;
    fake.apiPost.mockResolvedValue({
      ok: false,
      error: { code: "COOLDOWN", message, availableAt: availableAt.toISOString() },
    });
    const user = userEvent.setup();
    render(<ProfileScreen />);

    await user.click(screen.getByRole("button", { name: "Ganti nickname" }));
    await user.clear(screen.getByLabelText("Nickname baru"));
    await user.type(screen.getByLabelText("Nickname baru"), "Zahra Ayu");
    await user.click(screen.getByRole("button", { name: "Simpan nickname" }));

    const note = await screen.findByText(message);
    const rename = screen.getByRole("button", { name: "Ganti nickname" });
    expect(rename.getAttribute("aria-disabled")).toBe("true");
    expect(rename.getAttribute("aria-describedby")).toBe(note.id);
    expect(screen.queryByLabelText("Nickname baru")).toBeNull();
    expect(fake.clearLeaderboardCache).not.toHaveBeenCalled();
  });

  it("password section hidden for google-only", async () => {
    setMember({}, ["google.com"]);
    const view = render(<ProfileScreen />);
    expect(screen.queryByRole("button", { name: "Ganti password" })).toBeNull();
    view.unmount();

    setMember({}, ["password", "google.com"]);
    fake.changePassword.mockResolvedValue({ kind: "error", message: "Password lama salah." });
    const user = userEvent.setup();
    render(<ProfileScreen />);
    await user.click(screen.getByRole("button", { name: "Ganti password" }));
    await user.type(screen.getByLabelText("Password lama"), "lama12345");
    await user.type(screen.getByLabelText("Password baru"), "baru12345");
    await user.click(screen.getByRole("button", { name: "Simpan password" }));
    expect(fake.changePassword).toHaveBeenCalledWith("lama12345", "baru12345", fake.deps);
    expect((await screen.findByRole("alert")).textContent).toBe("Password lama salah.");
  });

  it("delete requires typing HAPUS", async () => {
    fake.deleteAccount.mockResolvedValue({ kind: "ok" });
    const user = userEvent.setup();
    render(<ProfileScreen />);

    await user.click(screen.getByRole("button", { name: "Hapus akun" }));
    const dialog = screen.getByRole("dialog", { name: "Hapus akun" });
    const confirm = within(dialog).getByRole("button", { name: "Hapus akun permanen" });
    const password = within(dialog).getByLabelText("Password");
    const typed = within(dialog).getByLabelText("Ketik HAPUS");

    await user.type(password, "rahasia123");
    await user.type(typed, "hapus");
    expect(confirm.getAttribute("aria-disabled")).toBe("true");
    await user.click(confirm);
    expect(fake.deleteAccount).not.toHaveBeenCalled();

    await user.clear(typed);
    await user.type(typed, "HAPUS");
    expect(confirm.getAttribute("aria-disabled")).toBeNull();
    await user.click(confirm);

    expect(fake.deleteAccount).toHaveBeenCalledWith({ password: "rahasia123" }, fake.deps);
    await waitFor(() => expect(fake.push).toHaveBeenCalledWith("/"));
    expect(takeAccountFlash()).toEqual({ kind: "info", message: "Akunmu sudah dihapus." });
    expect(fake.replace).not.toHaveBeenCalled();
  });

  it("delete: a Google account reauthenticates with a popup, and REAUTH_REQUIRED shows its message", async () => {
    setMember({}, ["google.com"]);
    fake.deleteAccount.mockResolvedValue({ kind: "error", message: "Masuk ulang dulu sebelum menghapus akun." });
    const user = userEvent.setup();
    render(<ProfileScreen />);

    await user.click(screen.getByRole("button", { name: "Hapus akun" }));
    const dialog = screen.getByRole("dialog", { name: "Hapus akun" });
    expect(within(dialog).queryByLabelText("Password")).toBeNull();
    await user.type(within(dialog).getByLabelText("Ketik HAPUS"), "HAPUS");
    await user.click(within(dialog).getByRole("button", { name: "Hapus akun permanen" }));

    expect(fake.deleteAccount).toHaveBeenCalledWith({}, fake.deps);
    expect((await within(dialog).findByRole("alert")).textContent).toBe("Masuk ulang dulu sebelum menghapus akun.");
    expect(fake.push).not.toHaveBeenCalled();
  });

  it("hide toggle posts settings", async () => {
    let resolveSave!: (value: unknown) => void;
    fake.apiPost.mockReturnValueOnce(new Promise((resolve) => (resolveSave = resolve)));
    const user = userEvent.setup();
    render(<ProfileScreen />);

    const toggle = screen.getByRole("switch", { name: "Sembunyikan aku dari leaderboard" }) as HTMLInputElement;
    expect(toggle.checked).toBe(false);
    await user.click(toggle);
    // Optimistic: the switch moves before the save answers.
    expect(toggle.checked).toBe(true);
    expect(toggle.getAttribute("aria-busy")).toBe("true");
    expect(fake.apiPost).toHaveBeenCalledTimes(1);
    expect(fake.apiPost).toHaveBeenCalledWith("/api/profile/settings", { hideFromLeaderboard: true }, "token-1");

    // One save at a time: a click while it is pending posts nothing and leaves the switch as it is.
    await user.click(toggle);
    expect(fake.apiPost).toHaveBeenCalledTimes(1);
    expect(toggle.checked).toBe(true);
    expect(fake.clearLeaderboardCache).not.toHaveBeenCalled();

    resolveSave({ ok: true, data: { theme: "auto", hideFromLeaderboard: true } });
    await waitFor(() => expect(toggle.getAttribute("aria-busy")).toBeNull());
    expect(toggle.checked).toBe(true);
    // Saved: the kept leaderboard read no longer matches, so it is dropped.
    expect(fake.clearLeaderboardCache).toHaveBeenCalledTimes(1);

    // A failed save puts the switch back and says so.
    fake.apiPost.mockResolvedValueOnce({ ok: false, error: { code: "NETWORK", message: "Tidak ada koneksi. Coba lagi." } });
    await user.click(toggle);
    await waitFor(() => expect(toggle.checked).toBe(true));
    expect((await screen.findByRole("alert")).textContent).toBe("Tidak ada koneksi. Coba lagi.");
    expect(fake.clearLeaderboardCache).toHaveBeenCalledTimes(1);
  });

  it("the 'Suara finis' switch is saved in this browser only", async () => {
    localStorage.removeItem("jariyah:sound");
    const user = userEvent.setup();
    render(<ProfileScreen />);
    const toggle = screen.getByRole("switch", { name: "Suara finis" }) as HTMLInputElement;
    expect(toggle.checked).toBe(true);
    await user.click(toggle);
    expect(toggle.checked).toBe(false);
    expect(localStorage.getItem("jariyah:sound")).toBe("off");
    await user.click(toggle);
    expect(localStorage.getItem("jariyah:sound")).toBe("on");
    expect(fake.apiPost).not.toHaveBeenCalled();
    localStorage.removeItem("jariyah:sound");
  });

  it("uploads a compressed photo after confirming, and removes it", async () => {
    fake.compressAvatar.mockResolvedValue({ ok: true, dataUrl: "data:image/webp;base64,UklGRg==" });
    fake.apiPost.mockResolvedValue({ ok: true, data: { nextChangeAt: new Date().toISOString() } });
    const user = userEvent.setup();
    const view = render(<ProfileScreen />);

    const input = screen.getByLabelText("Pilih foto", { selector: "input" });
    const photo = new File([new Uint8Array(20)], "foto.png", { type: "image/png" });
    await user.upload(input, photo);
    expect(fake.compressAvatar).toHaveBeenCalledWith(photo);
    expect(await screen.findByAltText("Pratinjau foto profil baru")).toBeTruthy();
    expect(fake.apiPost).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Pasang foto" }));
    expect(fake.apiPost).toHaveBeenCalledWith(
      "/api/profile/avatar",
      { avatar: "data:image/webp;base64,UklGRg==" },
      "token-1",
    );
    view.unmount();

    fake.apiPost.mockReset().mockResolvedValue({ ok: true, data: { nextChangeAt: new Date().toISOString() } });
    setMember({ avatar: "data:image/webp;base64,UklGRg==" });
    render(<ProfileScreen />);
    expect(screen.getByAltText("Foto profil Zahra")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Hapus foto" }));
    await user.click(screen.getByRole("button", { name: "Ya, hapus foto" }));
    expect(fake.apiPost).toHaveBeenCalledWith("/api/profile/avatar", { avatar: null }, "token-1");
  });

  it("a photo that cannot be used shows why", async () => {
    fake.compressAvatar.mockResolvedValue({ ok: false, message: "Foto harus berformat JPG, PNG, atau WebP." });
    const user = userEvent.setup({ applyAccept: false });
    render(<ProfileScreen />);
    await user.upload(
      screen.getByLabelText("Pilih foto", { selector: "input" }),
      new File([new Uint8Array(5)], "a.gif", { type: "image/gif" }),
    );
    expect((await screen.findByRole("alert")).textContent).toBe("Foto harus berformat JPG, PNG, atau WebP.");
  });

  it("signs out to a guest and goes home without bouncing to /daftar", async () => {
    const user = userEvent.setup();
    const view = render(<ProfileScreen />);
    fake.signOutToGuest.mockImplementation(async () => {
      fake.auth = { ...fake.auth, uid: "guest-2", isGuest: true };
      fake.player = { player: toPlayerView(undefined, true), loading: false, error: false };
      view.rerender(<ProfileScreen />);
    });
    await user.click(screen.getByRole("button", { name: "Keluar" }));
    await waitFor(() => expect(fake.push).toHaveBeenCalledWith("/"));
    expect(fake.replace).not.toHaveBeenCalled();
  });

  it("a failed sign-out stays on the profile, says so, and allows another try", async () => {
    fake.signOutToGuest.mockRejectedValueOnce(new Error("auth/network-request-failed"));
    const user = userEvent.setup();
    render(<ProfileScreen />);

    const signOut = screen.getByRole("button", { name: "Keluar" });
    await user.click(signOut);

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Tidak bisa keluar. Periksa koneksi, lalu coba lagi.",
    );
    expect(fake.push).not.toHaveBeenCalled();
    expect(fake.replace).not.toHaveBeenCalled();
    expect(signOut.getAttribute("aria-busy")).toBeNull();

    // Still signed in: a second try works and goes home.
    await user.click(signOut);
    await waitFor(() => expect(fake.push).toHaveBeenCalledWith("/"));
    expect(fake.signOutToGuest).toHaveBeenCalledTimes(2);
  });

  it("sends a guest to /daftar", () => {
    fake.auth = { ...fake.auth, uid: "guest-1", isGuest: true, providers: [] };
    fake.player = { player: toPlayerView(undefined, true), loading: false, error: false };
    render(<ProfileScreen />);
    expect(fake.replace).toHaveBeenCalledWith("/daftar");
    expect(screen.queryByRole("button", { name: "Keluar" })).toBeNull();
  });

  it("shows the streak now and the best streak", () => {
    setMember({ streak: { current: 4, best: 12, lastActiveDate: null, since: null }, totalReadings: 1234 });
    render(<ProfileScreen />);
    // lastActiveDate null: the streak is broken, so it shows 0 (displayStreak); the best stays.
    expect(screen.getByText("Streak sekarang").nextElementSibling?.textContent).toBe("0 hari");
    expect(screen.getByText("Streak terbaik").nextElementSibling?.textContent).toBe("12 hari");
    expect(screen.getByText("Total bacaan").nextElementSibling?.textContent).toBe("1.234");
  });
});
