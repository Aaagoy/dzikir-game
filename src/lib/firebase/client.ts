import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";

type FirebaseClient = { app: FirebaseApp; auth: Auth; db: Firestore };

let cached: FirebaseClient | null = null;

/** Lazy browser-only Firebase client. */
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
  const db = getFirestore(app);

  if (fresh && useEmulators) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }

  cached = { app, auth, db };
  return cached;
}
