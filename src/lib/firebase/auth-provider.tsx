"use client";

import { onAuthStateChanged, signInAnonymously, signOut, type User } from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SignInError } from "./auth-errors";
import { getFirebase } from "./client";

/** Sign-in providers the game offers (anonymous guests have none). */
export type AccountProvider = "password" | "google.com";

export type AuthValue = {
  uid: string | null;
  isGuest: boolean;
  ready: boolean;
  /** Providers linked to the account; empty for a guest. "Ganti password" shows only with `password`. */
  providers: AccountProvider[];
  email: string | null;
  getIdToken(): Promise<string>;
  /**
   * Forces a new ID token and reloads the user, then publishes it again. Call it after linking a guest: the SDK
   * mutates the same user object in place and fires no auth state change, so `isGuest` would stay stale otherwise.
   */
  refresh(): Promise<void>;
  /** Signs out and resolves once the new, clean guest is signed in (PRD §4.4). */
  signOutToGuest(): Promise<void>;
};

/** What the UI reads from a Firebase user, copied so an in-place mutation of the user shows as a new value. */
type UserView = { uid: string; isGuest: boolean; providers: AccountProvider[]; email: string | null };

function toUserView(user: User): UserView {
  const providers: AccountProvider[] = [];
  for (const { providerId } of user.providerData ?? []) {
    if ((providerId === "password" || providerId === "google.com") && !providers.includes(providerId)) {
      providers.push(providerId);
    }
  }
  return { uid: user.uid, isGuest: user.isAnonymous, providers, email: user.email ?? null };
}

const AuthContext = createContext<AuthValue | null>(null);

/**
 * Signs in anonymously when there is no user. No UI. If that first sign-in failed, `getIdToken()` tries once more
 * (sharing a sign-in already in flight) and throws `SignInError` when it fails again.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [view, setView] = useState<UserView | null>(null);
  const [ready, setReady] = useState(false);
  const userRef = useRef<User | null>(null);
  // Whether the first auth state is known: before that a sign-in could replace a persisted user.
  const readyRef = useRef(false);
  // The guest sign-in in flight, so a second one is never started meanwhile.
  const signingIn = useRef<Promise<User> | null>(null);

  const signIn = useCallback((): Promise<User> => {
    if (signingIn.current) return signingIn.current;
    const attempt = signInAnonymously(getFirebase().auth).then(
      (credential) => {
        if (signingIn.current === attempt) signingIn.current = null;
        userRef.current = credential.user;
        return credential.user;
      },
      (err: unknown) => {
        if (signingIn.current === attempt) signingIn.current = null;
        throw err;
      },
    );
    signingIn.current = attempt;
    return attempt;
  }, []);

  useEffect(() => {
    const { auth } = getFirebase();
    return onAuthStateChanged(auth, (next) => {
      if (next) {
        userRef.current = next;
        signingIn.current = null;
        readyRef.current = true;
        setView(toUserView(next));
        setReady(true);
        return;
      }
      // A late "signed out" event after a new guest already exists (signOutToGuest signed in first): ignore it.
      if (auth.currentUser) return;
      userRef.current = null;
      setView(null);
      if (signingIn.current) return;
      signIn().catch(() => {
        readyRef.current = true;
        setReady(true);
      });
    });
  }, [signIn]);

  const getIdToken = useCallback(async () => {
    let current = userRef.current;
    if (!current) {
      if (!signingIn.current && !readyRef.current) throw new Error("Auth state not known yet");
      try {
        current = await signIn();
      } catch {
        throw new SignInError();
      }
    }
    return current.getIdToken();
  }, [signIn]);

  const refresh = useCallback(async () => {
    const current = getFirebase().auth.currentUser ?? userRef.current;
    if (!current) return;
    try {
      await current.getIdToken(true);
      await current.reload();
    } finally {
      // Publish even if the network dropped: a successful link already updated the user object in place.
      const latest = getFirebase().auth.currentUser ?? current;
      userRef.current = latest;
      setView(toUserView(latest));
    }
  }, []);

  const signOutToGuest = useCallback(async () => {
    const previous = userRef.current;
    await signOut(getFirebase().auth);
    // Until the "signed out" event arrives, getIdToken() must not hand out the old (maybe just deleted) user's token.
    if (userRef.current === previous) userRef.current = null;
    // The listener's "signed out" path may already have started the guest sign-in; signIn() then shares it, so
    // exactly one new anonymous user is created whichever comes first.
    try {
      const guest = await signIn();
      setView(toUserView(guest));
    } catch {
      // Offline: getIdToken() retries the guest sign-in when it is next needed.
    }
  }, [signIn]);

  const value = useMemo<AuthValue>(
    () => ({
      uid: view?.uid ?? null,
      isGuest: view?.isGuest ?? true,
      ready,
      providers: view?.providers ?? [],
      email: view?.email ?? null,
      getIdToken,
      refresh,
      signOutToGuest,
    }),
    [view, ready, getIdToken, refresh, signOutToGuest],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}
