import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";
import { getFirebase } from "./client";

let cached: Firestore | null = null;

/** Lazy browser-only Firestore client (read-only use: the client never writes, AGENTS.md rule 3). */
export function getDb(): Firestore {
  if (cached) return cached;
  const { app, emulators } = getFirebase();
  const db = getFirestore(app);
  if (emulators) connectFirestoreEmulator(db, "127.0.0.1", 8085);
  cached = db;
  return cached;
}
