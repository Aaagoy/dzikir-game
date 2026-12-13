/** Thrown by `getIdToken()` when there is no user and signing in as a guest failed again. */
export class SignInError extends Error {
  constructor() {
    super("Guest sign-in failed");
    this.name = "SignInError";
  }
}

/** The `auth/*` code of a Firebase Auth error, or "" for anything else. */
export function authErrorCode(err: unknown): string {
  if (typeof err !== "object" || err === null) return "";
  const code = (err as { code?: unknown }).code;
  return typeof code === "string" ? code : "";
}

/** Shown for any code not listed below. */
export const AUTH_FALLBACK_MESSAGE = "Terjadi gangguan. Coba lagi.";

const WRONG_EMAIL_OR_PASSWORD = "Email atau password salah.";

// Neutral wording: no message says whether an email has an account (email enumeration protection, ARCHITECTURE §9).
const MESSAGES: Record<string, string> = {
  "auth/invalid-email": "Format email tidak valid.",
  "auth/missing-email": "Isi email dulu.",
  "auth/missing-password": "Isi password dulu.",
  "auth/weak-password": "Password minimal 8 karakter.",
  "auth/user-not-found": WRONG_EMAIL_OR_PASSWORD,
  "auth/wrong-password": WRONG_EMAIL_OR_PASSWORD,
  "auth/invalid-credential": WRONG_EMAIL_OR_PASSWORD,
  "auth/invalid-login-credentials": WRONG_EMAIL_OR_PASSWORD,
  "auth/email-already-in-use": "Email ini sudah terdaftar. Masuk dengan password akun itu.",
  "auth/credential-already-in-use": "Akun ini sudah terdaftar. Coba masuk.",
  "auth/provider-already-linked": "Akunmu sudah terdaftar.",
  "auth/account-exists-with-different-credential": "Tidak bisa masuk dengan cara ini. Coba cara masuk yang lain.",
  "auth/user-mismatch": "Akun yang dipilih berbeda dengan akun yang sedang masuk.",
  "auth/user-disabled": "Akun ini tidak bisa dipakai.",
  "auth/requires-recent-login": "Masuk ulang dulu, lalu coba lagi.",
  "auth/too-many-requests": "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.",
  "auth/network-request-failed": "Tidak ada koneksi. Coba lagi.",
  "auth/popup-closed-by-user": "Jendela masuk ditutup sebelum selesai.",
  "auth/cancelled-popup-request": "Jendela masuk ditutup sebelum selesai.",
  "auth/popup-blocked": "Jendela masuk diblokir browser. Izinkan pop-up untuk situs ini lalu coba lagi.",
  "auth/operation-not-allowed": "Cara masuk ini belum tersedia.",
  "auth/unauthorized-domain": "Cara masuk ini belum tersedia di alamat ini.",
  "auth/internal-error": AUTH_FALLBACK_MESSAGE,
};

/** Indonesian message for a Firebase Auth error code (`auth/...`), with a neutral fallback. */
export function authErrorMessage(code: string): string {
  return MESSAGES[code] ?? AUTH_FALLBACK_MESSAGE;
}
