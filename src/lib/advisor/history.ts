import type { Content, Part } from "firebase/ai"

/** Maximum number of user/model text turns retained across advisor requests. */
export const MAX_ADVISOR_HISTORY_MESSAGES = 20

function isPlainTextPart(part: Part): part is { text: string } {
  if (!part || typeof part !== "object") return false
  if ("functionCall" in part || "functionResponse" in part) return false
  return typeof (part as { text?: unknown }).text === "string" && (part as { text: string }).text.trim().length > 0
}

/**
 * Strip tool call/response turns (which can contain full grade lists) from
 * saved Gemini chat history and cap the remaining text turns to the most recent
 * `maxMessages`, ensuring the slice begins on a `user` turn.
 */
export function trimAdvisorHistory(
  history: Content[],
  maxMessages = MAX_ADVISOR_HISTORY_MESSAGES,
): Content[] {
  if (maxMessages <= 0) return []

  const textTurns: Content[] = []
  for (const item of history) {
    if (item.role !== "user" && item.role !== "model") continue
    const textParts = (item.parts ?? []).filter(isPlainTextPart).map((p) => ({ text: p.text }))
    if (textParts.length === 0) continue
    textTurns.push({ role: item.role, parts: textParts })
  }

  let trimmed = textTurns.length > maxMessages ? textTurns.slice(-maxMessages) : textTurns
  // Gemini requires chat history to start with a user turn.
  const firstUser = trimmed.findIndex((t) => t.role === "user")
  if (firstUser === -1) return []
  if (firstUser > 0) trimmed = trimmed.slice(firstUser)
  return trimmed
}
