import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { onSnapshot, setDoc, type DocumentData } from "firebase/firestore"
import { onAuthStateChanged, type User } from "firebase/auth"
import { auth } from "../firebase"
import { setMonitoringUser } from "../monitoring"
import { canWriteUserDoc, LISTENER_LOST_MESSAGE } from "./userDocGuard"
import { userDocRef } from "./userDocRef"

/**
 * Single source of truth for the signed-in user's Firestore document.
 * ------------------------------------------------------------------
 * Subscribes to `users/{uid}` once with onSnapshot and shares the data with
 * every consumer (profile, timetable, degree plan, co-op). This replaces the
 * previous pattern where each hook independently getDoc'd the same document —
 * cutting redundant reads and keeping all views live and consistent after a
 * write (no stale state).
 */

type UserDocContextValue = {
  user: User | null
  authLoading: boolean
  data: DocumentData | null
  /** True until both auth state and the first snapshot have resolved. */
  loading: boolean
  /** True when the live Firestore listener errored and stopped syncing. */
  error: boolean
  /** Merge a partial into the user document (optimistic + persisted). */
  update: (partial: Record<string, unknown>) => Promise<void>
  /** Temporarily suppress writes (e.g. while deleting the user document). */
  setWritesSuspended: (suspended: boolean) => void
}

const UserDocContext = createContext<UserDocContextValue | null>(null)

export function UserDocProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(auth.currentUser)
  const [authLoading, setAuthLoading] = useState(true)
  const [data, setData] = useState<DocumentData | null>(null)
  const [docLoading, setDocLoading] = useState(true)
  const [listenerError, setListenerError] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const writesSuspendedRef = useRef(false)

  const setWritesSuspended = useCallback((suspended: boolean) => {
    writesSuspendedRef.current = suspended
  }, [])

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u)
      setMonitoringUser(u?.uid ?? null)
      setAuthLoading(false)
    })
  }, [])

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      writesSuspendedRef.current = false
      setData(null)
      setListenerError(false)
      setDocLoading(false)
      return
    }
    setDocLoading(true)
    setListenerError(false)
    const unsub = onSnapshot(
      userDocRef(user.uid),
      (snap) => {
        setData(snap.exists() ? snap.data() : {})
        setListenerError(false)
        setDocLoading(false)
      },
      () => {
        // Keep the last good data intact; mark error so writes are refused until reload.
        setListenerError(true)
        setDocLoading(false)
      }
    )
    return unsub
  }, [user, authLoading])

  const update = useCallback(
    async (partial: Record<string, unknown>) => {
      const guard = canWriteUserDoc({
        hasUser: Boolean(user),
        writesSuspended: writesSuspendedRef.current,
        listenerError,
      })
      if (!guard.allowed) {
        if (guard.message) {
          setSaveError(guard.message)
          throw new Error(guard.message)
        }
        return
      }
      if (!user) return
      // Optimistic local merge; onSnapshot confirms with the server value.
      const prevData = data
      setData((prev) => ({ ...(prev ?? {}), ...partial }))
      try {
        await setDoc(userDocRef(user.uid), partial, { merge: true })
      } catch (err) {
        // Roll back the optimistic merge so the UI doesn't show unsaved changes as saved.
        setData(prevData)
        setSaveError(err instanceof Error ? err.message : "Failed to save changes")
        throw err
      }
    },
    [user, data, listenerError]
  )

  const value = useMemo<UserDocContextValue>(
    () => ({
      user,
      authLoading,
      data,
      loading: authLoading || docLoading,
      error: listenerError,
      update,
      setWritesSuspended,
    }),
    [user, authLoading, data, docLoading, listenerError, update, setWritesSuspended]
  )

  const activeAlert = listenerError ? LISTENER_LOST_MESSAGE : saveError

  return (
    <UserDocContext.Provider value={value}>
      {children}
      {activeAlert && (
        <div
          role="alert"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex max-w-md items-center gap-3 rounded-xl border border-red-500/30 bg-red-950/90 px-4 py-3 text-sm text-red-200 shadow-lg backdrop-blur"
        >
          <span>{listenerError ? activeAlert : `Couldn't save your changes: ${activeAlert}`}</span>
          {listenerError ? (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-7 flex-shrink-0 rounded-md border border-red-400/40 bg-red-500/20 px-2.5 py-1 text-xs font-medium text-red-100 hover:bg-red-500/30"
            >
              Reload
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSaveError(null)}
              className="inline-flex size-7 flex-shrink-0 items-center justify-center text-red-300 hover:text-white"
              aria-label="Dismiss"
            >
              ✕
            </button>
          )}
        </div>
      )}
    </UserDocContext.Provider>
  )
}

export function useUserDoc(): UserDocContextValue {
  const ctx = useContext(UserDocContext)
  if (!ctx) throw new Error("useUserDoc must be used within a UserDocProvider")
  return ctx
}
