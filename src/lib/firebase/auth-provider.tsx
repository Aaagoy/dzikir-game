"use client";

import { onAuthStateChanged, signInAnonymously, type User } from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SignInError } from "./auth-errors";
import { getFirebase } from "./client";

export type AuthValue = {
  uid: string | null;
  isGuest: boolean;
  ready: boolean;
  getIdToken(): Promise<string>;
};

const AuthContext = createContext<AuthValue | null>(null);

/**
 * Signs in anonymously when there is no user. No UI. If that first sign-in failed, `getIdToken()` tries once more
 * (sharing a sign-in already in flight) and throws `SignInError` when it fails again.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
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
        setUser(next);
        setReady(true);
        return;
      }
      userRef.current = null;
      setUser(null);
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

  const value = useMemo<AuthValue>(
    () => ({ uid: user?.uid ?? null, isGuest: user?.isAnonymous ?? true, ready, getIdToken }),
    [user, ready, getIdToken],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}
