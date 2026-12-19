import { deleteUser, signOut, type User } from "firebase/auth"
import { deleteDoc } from "firebase/firestore"
import { deleteObject, listAll, ref } from "firebase/storage"
import { errorCode } from "../errors"
import { auth, storage } from "../firebase"
import { userDocRef } from "./userDocRef"

const ADVISOR_SESSION_KEYS = ["advisor-chat", "advisor-teaser-seen"] as const

/** Maximum sign-in age allowed before destructive account deletion (5 minutes). */
export const RECENT_LOGIN_MAX_AGE_MS = 5 * 60 * 1000

/** Error thrown when the current sign-in is too old to delete the account safely. */
export class RecentLoginRequiredError extends Error {
  code = "auth/requires-recent-login" as const
  constructor() {
    super("Recent sign-in required before deleting account.")
    this.name = "RecentLoginRequiredError"
  }
}

/** Returns true when the typed confirmation email matches the signed-in account's email. */
export function emailMatchesConfirmation(
  typed: string,
  accountEmail: string | null | undefined,
): boolean {
  const expected = accountEmail?.trim().toLowerCase() ?? ""
  if (!expected) return false
  return typed.trim().toLowerCase() === expected
}

/**
 * Returns true when `authTime` (from Firebase `IdTokenResult.authTime`) is within
 * `maxAgeMs` of `nowMs`. Prevents deleting Firestore/Storage data when `deleteUser`
 * would subsequently fail with `auth/requires-recent-login`.
 */
export function isRecentSignIn(
  authTime: string | number | null | undefined,
  nowMs = Date.now(),
  maxAgeMs = RECENT_LOGIN_MAX_AGE_MS,
): boolean {
  if (authTime === null || authTime === undefined || authTime === "") return false
  const parsedMs = typeof authTime === "number" ? authTime : Date.parse(authTime)
  if (!Number.isFinite(parsedMs)) return false
  return nowMs - parsedMs <= maxAgeMs
}

/** Clear ephemeral advisor chat state from browser sessionStorage. */
export function clearLocalAdvisorSession(
  storageApi: Pick<Storage, "removeItem"> | undefined = typeof sessionStorage !== "undefined"
    ? sessionStorage
    : undefined,
): void {
  if (!storageApi) return
  try {
    for (const key of ADVISOR_SESSION_KEYS) {
      storageApi.removeItem(key)
    }
  } catch {
    // Ignore storage unavailability (e.g. restricted browsing modes).
  }
}

/**
 * Permanently delete a user's Storage avatars, Firestore document, and Auth account.
 * Verifies a recent sign-in BEFORE deleting any data so a stale session never
 * wipes user data while leaving the Auth login intact.
 */
export async function deleteAccountAndData(
  user: User,
  hooks?: { beforeDelete?: () => void; onAbort?: () => void },
): Promise<void> {
  const tokenResult = await user.getIdTokenResult()
  if (!isRecentSignIn(tokenResult.authTime)) {
    throw new RecentLoginRequiredError()
  }

  hooks?.beforeDelete?.()
  try {
    // Delete user-owned Storage files and Firestore doc while still signed in (rules require auth.uid == uid).
    const avatarFolder = ref(storage, `avatars/${user.uid}`)
    try {
      const listed = await listAll(avatarFolder)
      await Promise.all(listed.items.map((item) => deleteObject(item)))
    } catch (err) {
      if (errorCode(err) !== "storage/object-not-found") throw err
    }

    await deleteDoc(userDocRef(user.uid))
    await deleteUser(user)
  } catch (err) {
    hooks?.onAbort?.()
    throw err
  }

  clearLocalAdvisorSession()
  try {
    await signOut(auth)
  } catch {
    // User is already deleted; ignore signOut errors.
  }
}
