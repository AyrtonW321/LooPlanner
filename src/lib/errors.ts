/** Safely read a message from an unknown thrown value. */
export function errorMessage(e: unknown, fallback = "Something went wrong."): string {
  if (typeof e === "object" && e !== null && "message" in e) {
    const m = (e as Record<string, unknown>).message
    if (typeof m === "string" && m.trim()) return m
  }
  return fallback
}

/** Read a Firebase-style error code (e.g. "auth/requires-recent-login"). */
export function errorCode(e: unknown): string | undefined {
  if (typeof e === "object" && e !== null && "code" in e) {
    return String((e as Record<string, unknown>).code)
  }
  return undefined
}

const WRONG_CREDENTIALS = "Email or password is incorrect."

const AUTH_MESSAGES: Record<string, string | null> = {
  // Firebase hides which of the two was wrong, so strangers can't probe for registered emails.
  "auth/invalid-credential": WRONG_CREDENTIALS,
  "auth/wrong-password": WRONG_CREDENTIALS,
  "auth/user-not-found": WRONG_CREDENTIALS,
  "auth/email-already-in-use": "That email is already in use. Sign in instead.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/weak-password": "Choose a stronger password.",
  "auth/user-disabled": "This account has been disabled.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes, then try again.",
  "auth/network-request-failed": "Couldn't reach the server. Check your connection.",
  "auth/popup-blocked": "Your browser blocked the sign-in window. Allow pop-ups, then try again.",
  "auth/operation-not-allowed": "That sign-in method isn't turned on yet.",
  "auth/account-exists-with-different-credential":
    "You already have an account with this email. Sign in the way you did before.",
  // The user closed the window on purpose; nothing to report.
  "auth/popup-closed-by-user": null,
  "auth/cancelled-popup-request": null,
}

/** Plain-language text for a Firebase Auth error; null means show nothing. */
export function authErrorMessage(e: unknown, fallback: string): string | null {
  const code = errorCode(e)
  return code && Object.hasOwn(AUTH_MESSAGES, code) ? AUTH_MESSAGES[code] : fallback
}
