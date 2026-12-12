const AUTH = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key";
/** Set by `firebase emulators:exec`; falls back to the port in firebase.json. */
export const FIRESTORE_HOST = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8085";
const FIRESTORE_CLEAR = `http://${FIRESTORE_HOST}/emulator/v1/projects/demo-jariyah/databases/(default)/documents`;

type SignUpResult = { uid: string; idToken: string };

async function signUp(body: Record<string, unknown>): Promise<SignUpResult> {
  const res = await fetch(AUTH, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Auth emulator signUp failed: ${res.status}`);
  const json = (await res.json()) as { localId: string; idToken: string };
  return { uid: json.localId, idToken: json.idToken };
}

/** Anonymous (guest) user. */
export function signUpGuest(): Promise<SignUpResult> {
  return signUp({ returnSecureToken: true });
}

/** Registered user with email + password. */
export function signUpEmail(email: string): Promise<SignUpResult> {
  return signUp({ email, password: "password-123", returnSecureToken: true });
}

export async function clearFirestore(): Promise<void> {
  const res = await fetch(FIRESTORE_CLEAR, { method: "DELETE" });
  if (!res.ok) throw new Error(`Firestore emulator clear failed: ${res.status}`);
}
