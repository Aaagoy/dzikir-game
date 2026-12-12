"use client";

import { onAuthStateChanged, signInAnonymously, type User } from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { getFirebase } from "./client";

export type AuthValue = {
  uid: string | null;
  isGuest: boolean;
  ready: boolean;
  getIdToken(): Promise<string>;
};

const AuthContext = createContext<AuthValue | null>(null);

/** Signs in anonymously when there is no user. No UI. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const userRef = useRef<User | null>(null);
  const signingIn = useRef(false);

  useEffect(() => {
    const { auth } = getFirebase();
    return onAuthStateChanged(auth, (next) => {
      if (next) {
        userRef.current = next;
        signingIn.current = false;
        setUser(next);
        setReady(true);
        return;
      }
      userRef.current = null;
      setUser(null);
      if (signingIn.current) return;
      signingIn.current = true;
      signInAnonymously(auth).catch(() => {
        signingIn.current = false;
        setReady(true);
      });
    });
  }, []);

  const getIdToken = useCallback(async () => {
    const current = userRef.current;
    if (!current) throw new Error("Not signed in");
    return current.getIdToken();
  }, []);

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
