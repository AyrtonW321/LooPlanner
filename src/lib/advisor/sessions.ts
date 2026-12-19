import type { Content } from "firebase/ai"
import { MAX_ADVISOR_HISTORY_MESSAGES, trimAdvisorHistory } from "./history"
import type { ChatMessage } from "./types"

/** Maximum saved advisor conversations stored per user in Firestore. */
export const MAX_ADVISOR_SESSIONS = 10

const MAX_SESSION_TITLE = 52

export type AdvisorSession = {
  id: string
  title: string
  updatedAt: number
  messages: ChatMessage[]
}

export function createSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

/** Derive a concise session title from the first user message. */
export function deriveSessionTitle(messages: readonly ChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user" && m.text.trim().length > 0)
  if (!firstUser) return "New chat"
  const clean = firstUser.text.trim().replace(/\s+/g, " ")
  if (clean.length <= MAX_SESSION_TITLE) return clean
  return `${clean.slice(0, MAX_SESSION_TITLE - 1).trimEnd()}…`
}

/** Convert saved transcript messages into trimmed Gemini chat history. */
export function messagesToHistory(messages: readonly ChatMessage[]): Content[] {
  const raw: Content[] = messages.map((m) => ({
    role: m.role,
    parts: [{ text: m.text }],
  }))
  return trimAdvisorHistory(raw, MAX_ADVISOR_HISTORY_MESSAGES)
}

function isChatMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== "object") return false
  const rec = value as Record<string, unknown>
  return (
    (rec.role === "user" || rec.role === "model") &&
    typeof rec.text === "string" &&
    rec.text.trim().length > 0
  )
}

/** Validate and normalize persisted sessions from Firestore, newest first, capped at MAX_ADVISOR_SESSIONS. */
export function sanitizeAdvisorSessions(raw: unknown): AdvisorSession[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const valid: AdvisorSession[] = []

  for (const item of raw) {
    if (!item || typeof item !== "object") continue
    const rec = item as Record<string, unknown>
    if (typeof rec.id !== "string" || !rec.id.trim() || seen.has(rec.id)) continue
    const messages = Array.isArray(rec.messages)
      ? rec.messages.filter(isChatMessage).slice(-MAX_ADVISOR_HISTORY_MESSAGES)
      : []
    if (messages.length === 0) continue
    seen.add(rec.id)
    const updatedAt = typeof rec.updatedAt === "number" && Number.isFinite(rec.updatedAt) ? rec.updatedAt : 0
    const title =
      typeof rec.title === "string" && rec.title.trim().length > 0
        ? rec.title.trim().slice(0, MAX_SESSION_TITLE)
        : deriveSessionTitle(messages)
    valid.push({ id: rec.id, title, updatedAt, messages })
  }

  valid.sort((a, b) => b.updatedAt - a.updatedAt)
  return valid.slice(0, MAX_ADVISOR_SESSIONS)
}

/** Insert or update a session, bubble it to the top, and enforce the cap. */
export function upsertAdvisorSession(
  sessions: readonly AdvisorSession[],
  next: AdvisorSession,
): AdvisorSession[] {
  const capped: AdvisorSession = {
    ...next,
    title: next.title.trim() || deriveSessionTitle(next.messages),
    messages: next.messages.slice(-MAX_ADVISOR_HISTORY_MESSAGES),
  }
  const rest = sessions.filter((s) => s.id !== capped.id)
  return [capped, ...rest]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_ADVISOR_SESSIONS)
}

/** Remove a saved session by id. */
export function deleteAdvisorSession(
  sessions: readonly AdvisorSession[],
  id: string,
): AdvisorSession[] {
  return sessions.filter((s) => s.id !== id)
}
