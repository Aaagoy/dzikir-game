import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

const EMULATOR_VARS = ["FIRESTORE_EMULATOR_HOST", "FIREBASE_AUTH_EMULATOR_HOST"] as const;

/** A production deploy with an emulator host set would talk to no real database: refuse to start instead. */
export function assertNoEmulatorInProduction(env: Record<string, string | undefined>): void {
  if (env.VERCEL_ENV !== "production") return;
  const set = EMULATOR_VARS.filter((name) => env[name]);
  if (set.length > 0) throw new Error(`Firebase emulator hosts must not be set in production (${set.join(", ")})`);
}

function getApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;

  assertNoEmulatorInProduction(process.env);

  if (process.env.FIRESTORE_EMULATOR_HOST) {
    return initializeApp({ projectId: process.env.GCLOUD_PROJECT ?? "demo-jariyah" });
  }

  return initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
      clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    }),
  });
}

export function getAdmin(): { auth: Auth; db: Firestore } {
  const app = getApp();
  return { auth: getAuth(app), db: getFirestore(app) };
}
