const AUTH_BASE = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1";
const AUTH_KEY = "key=demo-key";
const PASSWORD = "password-123";
/** Set by `firebase emulators:exec`; falls back to the port in firebase.json. */
export const FIRESTORE_HOST = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8085";
const FIRESTORE_CLEAR = `http://${FIRESTORE_HOST}/emulator/v1/projects/demo-jariyah/databases/(default)/documents`;

type SignUpResult = { uid: string; idToken: string };

async function authCall(method: string, body: Record<string, unknown>): Promise<SignUpResult> {
  const res = await fetch(`${AUTH_BASE}/accounts:${method}?${AUTH_KEY}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Auth emulator ${method} failed: ${res.status}`);
  const json = (await res.json()) as { localId: string; idToken: string };
  return { uid: json.localId, idToken: json.idToken };
}

/** Anonymous (guest) user. */
export function signUpGuest(): Promise<SignUpResult> {
  return authCall("signUp", { returnSecureToken: true });
}

/** Registered user with email + password. */
export function signUpEmail(email: string): Promise<SignUpResult> {
  return authCall("signUp", { email, password: PASSWORD, returnSecureToken: true });
}

/** Signs in again as an existing email user: a fresh ID token with a new `auth_time`. */
export function signInEmail(email: string): Promise<SignUpResult> {
  return authCall("signInWithPassword", { email, password: PASSWORD, returnSecureToken: true });
}

/** Links a guest to email + password (same uid), as `linkWithCredential` does on the client. */
export function linkGuestToEmail(idToken: string, email: string): Promise<SignUpResult> {
  return authCall("update", { idToken, email, password: PASSWORD, returnSecureToken: true });
}

/** The `auth_time` claim of an ID token, as a Date. */
export function authTimeOf(idToken: string): Date {
  const payload = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString("utf8")) as { auth_time: number };
  return new Date(payload.auth_time * 1000);
}

export async function clearFirestore(): Promise<void> {
  const res = await fetch(FIRESTORE_CLEAR, { method: "DELETE" });
  if (!res.ok) throw new Error(`Firestore emulator clear failed: ${res.status}`);
}
