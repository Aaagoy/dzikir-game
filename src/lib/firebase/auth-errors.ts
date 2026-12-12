/** Thrown by `getIdToken()` when there is no user and signing in as a guest failed again. */
export class SignInError extends Error {
  constructor() {
    super("Guest sign-in failed");
    this.name = "SignInError";
  }
}
