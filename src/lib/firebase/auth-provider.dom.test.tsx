import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type FakeUser = {
  uid: string;
  isAnonymous: boolean;
  email?: string | null;
  providerData?: { providerId: string }[];
  getIdToken(forceRefresh?: boolean): Promise<string>;
  reload?(): Promise<void>;
};

const fake = vi.hoisted(() => ({
  listener: null as ((user: unknown) => void) | null,
  signInAnonymously: vi.fn(),
  signOut: vi.fn(),
  auth: { currentUser: null as unknown },
}));

vi.mock("./client", () => ({ getFirebase: () => ({ app: {}, auth: fake.auth, emulators: false }) }));
vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (_auth: unknown, cb: (user: unknown) => void) => {
    fake.listener = cb;
    return () => {};
  },
  signInAnonymously: fake.signInAnonymously,
  signOut: fake.signOut,
}));

import { AuthProvider, useAuth } from "./auth-provider";
import { SignInError } from "./auth-errors";

const guest = (uid: string): FakeUser => ({ uid, isAnonymous: true, getIdToken: async () => `token-${uid}` });

function deferred<T>() {
  let resolve: (v: T) => void = () => {};
  let reject: (e: unknown) => void = () => {};
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>;

beforeEach(() => {
  fake.listener = null;
  fake.signInAnonymously.mockReset();
  fake.signOut.mockReset();
  fake.auth.currentUser = null;
});

afterEach(cleanup);

describe("AuthProvider getIdToken", () => {
  it("retries the guest sign-in once after the first-visit sign-in failed", async () => {
    fake.signInAnonymously.mockRejectedValueOnce(new Error("offline"));
    const { result } = renderHook(() => useAuth(), { wrapper });
    act(() => fake.listener?.(null));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.uid).toBeNull();

    const user = guest("g1");
    fake.signInAnonymously.mockResolvedValueOnce({ user });
    await expect(result.current.getIdToken()).resolves.toBe("token-g1");
    expect(fake.signInAnonymously).toHaveBeenCalledTimes(2);
  });

  it("throws SignInError when the retry fails too", async () => {
    fake.signInAnonymously.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useAuth(), { wrapper });
    act(() => fake.listener?.(null));
    await waitFor(() => expect(result.current.ready).toBe(true));

    await expect(result.current.getIdToken()).rejects.toBeInstanceOf(SignInError);
    expect(fake.signInAnonymously).toHaveBeenCalledTimes(2);
  });

  it("waits for a sign-in already in flight instead of starting another", async () => {
    const pending = deferred<{ user: FakeUser }>();
    fake.signInAnonymously.mockReturnValueOnce(pending.promise);
    const { result } = renderHook(() => useAuth(), { wrapper });
    act(() => fake.listener?.(null));

    const token = result.current.getIdToken();
    await act(async () => pending.resolve({ user: guest("g2") }));

    await expect(token).resolves.toBe("token-g2");
    expect(fake.signInAnonymously).toHaveBeenCalledTimes(1);
  });

  it("uses the signed-in user without signing in again", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    act(() => fake.listener?.(guest("g3")));
    await waitFor(() => expect(result.current.uid).toBe("g3"));
    await expect(result.current.getIdToken()).resolves.toBe("token-g3");
    expect(fake.signInAnonymously).not.toHaveBeenCalled();
  });
});

describe("AuthProvider account state", () => {
  it("refresh updates isGuest after link", async () => {
    const user: FakeUser = {
      uid: "u1",
      isAnonymous: true,
      email: null,
      providerData: [],
      getIdToken: vi.fn(async () => "token-u1"),
      reload: vi.fn(async () => {}),
    };
    fake.auth.currentUser = user;
    const { result } = renderHook(() => useAuth(), { wrapper });
    act(() => fake.listener?.(user));
    await waitFor(() => expect(result.current.uid).toBe("u1"));
    expect(result.current).toMatchObject({ isGuest: true, providers: [], email: null });

    // linkWithCredential mutates the same user object in place, so React sees no new user.
    user.isAnonymous = false;
    user.email = "a@contoh.id";
    user.providerData = [{ providerId: "password" }, { providerId: "phone" }];
    await act(() => result.current.refresh());

    expect(user.getIdToken).toHaveBeenCalledWith(true);
    expect(user.reload).toHaveBeenCalled();
    expect(result.current).toMatchObject({
      uid: "u1",
      isGuest: false,
      providers: ["password"],
      email: "a@contoh.id",
    });
  });

  it("reports google.com as a provider", async () => {
    const user: FakeUser = {
      uid: "u2",
      isAnonymous: false,
      email: "g@contoh.id",
      providerData: [{ providerId: "google.com" }],
      getIdToken: async () => "t",
    };
    const { result } = renderHook(() => useAuth(), { wrapper });
    act(() => fake.listener?.(user));
    await waitFor(() => expect(result.current.providers).toEqual(["google.com"]));
  });

  it("signOutToGuest ends as a new anonymous user", async () => {
    const member: FakeUser = {
      uid: "member",
      isAnonymous: false,
      email: "m@contoh.id",
      providerData: [{ providerId: "password" }],
      getIdToken: async () => "token-member",
    };
    fake.auth.currentUser = member;
    // The SDK reports the signed-out state to listeners before signOut() resolves.
    fake.signOut.mockImplementation(async () => {
      fake.auth.currentUser = null;
      fake.listener?.(null);
    });
    const fresh = guest("g-new");
    const pending = deferred<{ user: FakeUser }>();
    fake.signInAnonymously.mockReturnValueOnce(pending.promise);

    const { result } = renderHook(() => useAuth(), { wrapper });
    act(() => fake.listener?.(member));
    await waitFor(() => expect(result.current.isGuest).toBe(false));

    let done = false;
    let signedOut!: Promise<void>;
    act(() => {
      signedOut = result.current.signOutToGuest().then(() => {
        done = true;
      });
    });
    await act(async () => {});
    expect(done).toBe(false); // waits for the new guest

    await act(async () => {
      fake.auth.currentUser = fresh;
      pending.resolve({ user: fresh });
      fake.listener?.(fresh);
      await signedOut;
    });

    expect(fake.signOut).toHaveBeenCalledTimes(1);
    expect(fake.signInAnonymously).toHaveBeenCalledTimes(1);
    expect(result.current).toMatchObject({ uid: "g-new", isGuest: true, providers: [], email: null });
    await expect(result.current.getIdToken()).resolves.toBe("token-g-new");
  });

  it("signOutToGuest starts the guest sign-in itself when the signed-out event comes late", async () => {
    const member: FakeUser = { uid: "m2", isAnonymous: false, providerData: [], getIdToken: async () => "t" };
    fake.auth.currentUser = member;
    fake.signOut.mockImplementation(async () => {
      fake.auth.currentUser = null;
    });
    const fresh = guest("g-late");
    fake.signInAnonymously.mockImplementationOnce(async () => {
      fake.auth.currentUser = fresh;
      return { user: fresh };
    });

    const { result } = renderHook(() => useAuth(), { wrapper });
    act(() => fake.listener?.(member));
    await waitFor(() => expect(result.current.uid).toBe("m2"));

    await act(() => result.current.signOutToGuest());
    // The SDK's stale "signed out" event arrives after the new guest exists: no second sign-in.
    act(() => fake.listener?.(null));
    act(() => fake.listener?.(fresh));

    expect(fake.signInAnonymously).toHaveBeenCalledTimes(1);
    expect(result.current.uid).toBe("g-late");
  });

  it("refresh still publishes the linked user when the network drops after the link", async () => {
    const user: FakeUser = {
      uid: "u3",
      isAnonymous: true,
      email: null,
      providerData: [],
      getIdToken: async () => "t",
      reload: vi.fn(async () => {
        throw Object.assign(new Error("offline"), { code: "auth/network-request-failed" });
      }),
    };
    fake.auth.currentUser = user;
    const { result } = renderHook(() => useAuth(), { wrapper });
    act(() => fake.listener?.(user));
    await waitFor(() => expect(result.current.uid).toBe("u3"));

    user.isAnonymous = false;
    user.providerData = [{ providerId: "google.com" }];
    await act(async () => {
      await expect(result.current.refresh()).rejects.toThrow("offline");
    });
    expect(result.current).toMatchObject({ isGuest: false, providers: ["google.com"] });
  });

  it("signOutToGuest never hands out the old user's token while the new guest signs in", async () => {
    const member: FakeUser = { uid: "m3", isAnonymous: false, providerData: [], getIdToken: async () => "token-m3" };
    fake.auth.currentUser = member;
    // The "signed out" event has not arrived yet when signOut() resolves.
    fake.signOut.mockImplementation(async () => {
      fake.auth.currentUser = null;
    });
    const pending = deferred<{ user: FakeUser }>();
    fake.signInAnonymously.mockReturnValueOnce(pending.promise);

    const { result } = renderHook(() => useAuth(), { wrapper });
    act(() => fake.listener?.(member));
    await waitFor(() => expect(result.current.uid).toBe("m3"));

    let signedOut!: Promise<void>;
    act(() => {
      signedOut = result.current.signOutToGuest();
    });
    await act(async () => {});
    const token = result.current.getIdToken();

    const fresh = guest("g-after");
    await act(async () => {
      fake.auth.currentUser = fresh;
      pending.resolve({ user: fresh });
      await signedOut;
    });
    await expect(token).resolves.toBe("token-g-after");
    expect(fake.signInAnonymously).toHaveBeenCalledTimes(1);
  });
});
