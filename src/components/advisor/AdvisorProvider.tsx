import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useLocation } from "react-router-dom"
import { AdvisorContext, type AdvisorContextValue } from "./AdvisorContext"
import { isAdvisorOpen, isAdvisorRoute, type AdvisorMode } from "../../lib/advisor/mode"
import {
  createSessionId,
  deleteAdvisorSession,
  deriveSessionTitle,
  messagesToHistory,
  sanitizeAdvisorSessions,
  upsertAdvisorSession,
  type AdvisorSession,
} from "../../lib/advisor/sessions"
import { useAdvisorTools } from "../../lib/advisor/tools"
import type { ChatMessage } from "../../lib/advisor/types"
import { advisorErrorMessage } from "../../lib/appCheck"
import { useUserDoc } from "../../lib/data/userDoc"

type PendingTurn = {
  sessionId: string
  messages: ChatMessage[]
}

/** Shared live advisor state (popup visibility, saved Firestore sessions, and in-flight turns). */
export function AdvisorProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const { data, update } = useUserDoc()
  const { execute } = useAdvisorTools()

  const [rawMode, setRawMode] = useState<AdvisorMode>("closed")
  // null = follow most recent saved session; "new" = fresh unsaved chat; string = specific session id
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [pending, setPending] = useState<PendingTurn | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sessions = useMemo<AdvisorSession[]>(
    () => sanitizeAdvisorSessions(data?.advisorSessions),
    [data?.advisorSessions],
  )
  const sessionsRef = useRef(sessions)
  useEffect(() => {
    sessionsRef.current = sessions
  }, [sessions])

  const onAdvisorPage = isAdvisorRoute(pathname)
  const mode: AdvisorMode = onAdvisorPage ? "closed" : rawMode
  const open = isAdvisorOpen(mode)

  const setMode = useCallback((next: AdvisorMode) => {
    setRawMode(next)
  }, [])

  const activeSession = useMemo<AdvisorSession | null>(() => {
    if (selectedId === "new") return null
    if (selectedId) {
      const found = sessions.find((s) => s.id === selectedId)
      if (found) return found
    }
    return sessions[0] ?? null
  }, [selectedId, sessions])

  const activeSessionId = pending?.sessionId ?? activeSession?.id ?? null

  const messages = useMemo<ChatMessage[]>(() => {
    if (pending && (!activeSession || pending.sessionId === activeSession.id || selectedId === "new")) {
      return pending.messages
    }
    return activeSession?.messages ?? []
  }, [pending, activeSession, selectedId])

  const selectSession = useCallback((id: string) => {
    setSelectedId(id)
    setError(null)
  }, [])

  const startNewChat = useCallback(() => {
    setSelectedId("new")
    setPending(null)
    setError(null)
  }, [])

  const removeSession = useCallback(
    (id: string) => {
      const next = deleteAdvisorSession(sessionsRef.current, id)
      if (selectedId === id) setSelectedId(next[0]?.id ?? "new")
      if (pending?.sessionId === id) setPending(null)
      setError(null)
      void update({ advisorSessions: next }).catch(() => {})
    },
    [selectedId, pending, update],
  )

  const resetLocal = useCallback(() => {
    setRawMode("closed")
    setSelectedId(null)
    setPending(null)
    setBusy(false)
    setError(null)
  }, [])

  const send = useCallback(
    async (text: string) => {
      const q = text.trim()
      if (!q || busy) return

      const baseSession = selectedId === "new" ? null : activeSession
      const targetId = baseSession?.id ?? createSessionId()
      const baseMessages = baseSession?.messages ?? []
      const optimistic: ChatMessage[] = [...baseMessages, { role: "user", text: q }]

      setError(null)
      setPending({ sessionId: targetId, messages: optimistic })
      setBusy(true)

      try {
        // Lazy-load firebase/ai only on first advisor send.
        const { runAdvisorTurn } = await import("../../lib/advisor/agent")
        const { text: reply } = await runAdvisorTurn({
          history: messagesToHistory(baseMessages),
          userText: q,
          execute,
        })
        const finalMessages: ChatMessage[] = [...optimistic, { role: "model", text: reply }]
        const nextSession: AdvisorSession = {
          id: targetId,
          title: baseSession?.title || deriveSessionTitle(finalMessages),
          updatedAt: Date.now(),
          messages: finalMessages,
        }
        const nextSessions = upsertAdvisorSession(sessionsRef.current, nextSession)
        setSelectedId(targetId)
        setPending(null)
        void update({ advisorSessions: nextSessions }).catch(() => {})
      } catch (err) {
        setError(advisorErrorMessage(err, "The advisor is unavailable right now."))
        // Keep the user's message visible if they want to retry, or revert to base if empty.
        setPending(baseMessages.length > 0 ? { sessionId: targetId, messages: baseMessages } : null)
      } finally {
        setBusy(false)
      }
    },
    [busy, selectedId, activeSession, execute, update],
  )

  const value = useMemo<AdvisorContextValue>(
    () => ({
      mode,
      open,
      setMode,
      sessions,
      activeSessionId,
      messages,
      busy,
      error,
      selectSession,
      startNewChat,
      removeSession,
      send,
      resetLocal,
    }),
    [
      mode,
      open,
      setMode,
      sessions,
      activeSessionId,
      messages,
      busy,
      error,
      selectSession,
      startNewChat,
      removeSession,
      send,
      resetLocal,
    ],
  )

  return <AdvisorContext.Provider value={value}>{children}</AdvisorContext.Provider>
}
