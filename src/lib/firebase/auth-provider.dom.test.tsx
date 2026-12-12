import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type FakeUser = { uid: string; isAnonymous: boolean; getIdToken(): Promise<string> };

const fake = vi.hoisted(() => ({
  listener: null as ((user: unknown) => void) | null,
  signInAnonymously: vi.fn(),
}));

vi.mock("./client", () => ({ getFirebase: () => ({ app: {}, auth: {}, emulators: false }) }));
vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (_auth: unknown, cb: (user: unknown) => void) => {
    fake.listener = cb;
    return () => {};
  },
  signInAnonymously: fake.signInAnonymously,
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
