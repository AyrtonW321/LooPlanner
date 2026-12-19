export const LISTENER_LOST_MESSAGE =
  "Connection to your saved data was lost. Reload the page before making changes."

export type WriteGuardInput = {
  hasUser: boolean
  writesSuspended: boolean
  listenerError: boolean
}

export type WriteGuardResult =
  | { allowed: true }
  | {
      allowed: false
      reason: "unauthenticated" | "suspended" | "listener-error"
      message: string | null
    }

/**
 * Pure gate deciding whether a write to `users/{uid}` is safe to send.
 * Blocks writes after an `onSnapshot` listener error so stale/empty state
 * can never overwrite saved arrays or profile fields.
 */
export function canWriteUserDoc({
  hasUser,
  writesSuspended,
  listenerError,
}: WriteGuardInput): WriteGuardResult {
  if (!hasUser) {
    return { allowed: false, reason: "unauthenticated", message: null }
  }
  if (writesSuspended) {
    return { allowed: false, reason: "suspended", message: null }
  }
  if (listenerError) {
    return {
      allowed: false,
      reason: "listener-error",
      message: LISTENER_LOST_MESSAGE,
    }
  }
  return { allowed: true }
}
