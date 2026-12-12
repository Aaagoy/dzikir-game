import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";

// Firestore lives in ./firestore so pages that only need auth (every page, via AuthProvider) do not load its SDK.

type FirebaseClient = {
  app: FirebaseApp;
  auth: Auth;
  /** True when this app was created here with emulators on: Firestore must then connect to its emulator once. */
  emulators: boolean;
};

let cached: FirebaseClient | null = null;

/** Lazy browser-only Firebase client (app + auth). */
export function getFirebase(): FirebaseClient {
  if (typeof window === "undefined") {
    throw new Error("getFirebase() can only be used in the browser");
  }
  if (cached) return cached;

  const useEmulators = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true";
  const fallback = (value: string | undefined, demo: string) =>
    value || (useEmulators ? demo : undefined);

  const config = {
    apiKey: fallback(process.env.NEXT_PUBLIC_FIREBASE_API_KEY, "demo-key"),
    authDomain: fallback(
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      "demo-jariyah.firebaseapp.com",
    ),
    projectId: fallback(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID, "demo-jariyah"),
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };

  const fresh = getApps().length === 0;
  const app = fresh ? initializeApp(config) : getApp();
  const auth = getAuth(app);

  if (fresh && useEmulators) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  }

  cached = { app, auth, emulators: fresh && useEmulators };
  return cached;
}
