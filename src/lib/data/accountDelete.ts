const ADVISOR_SESSION_KEYS = ["advisor-chat", "advisor-teaser-seen"] as const

/** Returns true when the typed confirmation email matches the signed-in account's email. */
export function emailMatchesConfirmation(
  typed: string,
  accountEmail: string | null | undefined,
): boolean {
  const expected = accountEmail?.trim().toLowerCase() ?? ""
  if (!expected) return false
  return typed.trim().toLowerCase() === expected
}

/** Clear ephemeral advisor chat state from browser sessionStorage. */
export function clearLocalAdvisorSession(storage: Pick<Storage, "removeItem"> | undefined = typeof sessionStorage !== "undefined" ? sessionStorage : undefined): void {
  if (!storage) return
  try {
    for (const key of ADVISOR_SESSION_KEYS) {
      storage.removeItem(key)
    }
  } catch {
    // Ignore storage unavailability (e.g. restricted browsing modes).
  }
}
