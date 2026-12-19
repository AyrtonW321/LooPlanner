import { describe, expect, it } from "vitest"
import {
  deleteAdvisorSession,
  deriveSessionTitle,
  MAX_ADVISOR_SESSIONS,
  messagesToHistory,
  sanitizeAdvisorSessions,
  upsertAdvisorSession,
  type AdvisorSession,
} from "./sessions"

describe("advisor sessions", () => {
  it("derives a concise title from the first user message", () => {
    expect(deriveSessionTitle([])).toBe("New chat")
    expect(
      deriveSessionTitle([{ role: "user", text: "   What   should I take in 3B?  " }]),
    ).toBe("What should I take in 3B?")
    const long = "I want to specialize in machine learning and computational finance for my upper-year electives"
    const title = deriveSessionTitle([{ role: "user", text: long }])
    expect(title.length).toBeLessThanOrEqual(52)
    expect(title.endsWith("…")).toBe(true)
  })

  it("converts transcript messages to trimmed Gemini history starting with a user turn", () => {
    const history = messagesToHistory([
      { role: "model", text: "stray" },
      { role: "user", text: "Hi" },
      { role: "model", text: "Hello!" },
    ])
    expect(history).toEqual([
      { role: "user", parts: [{ text: "Hi" }] },
      { role: "model", parts: [{ text: "Hello!" }] },
    ])
  })

  it("sanitizes Firestore payloads, deduplicates ids, sorts newest first, and caps count", () => {
    const raw = [
      null,
      { id: "empty", title: "Empty", updatedAt: 100, messages: [] },
      { id: "a", title: "Older", updatedAt: 10, messages: [{ role: "user", text: "One" }] },
      { id: "b", title: "", updatedAt: 20, messages: [{ role: "user", text: "Derived title" }] },
      { id: "a", title: "Duplicate", updatedAt: 30, messages: [{ role: "user", text: "Dup" }] },
    ]
    const result = sanitizeAdvisorSessions(raw)
    expect(result.map((s) => s.id)).toEqual(["b", "a"])
    expect(result[0].title).toBe("Derived title")
  })

  it("upserts and caps saved sessions at MAX_ADVISOR_SESSIONS", () => {
    let list: AdvisorSession[] = []
    for (let i = 0; i < MAX_ADVISOR_SESSIONS + 3; i++) {
      list = upsertAdvisorSession(list, {
        id: `s-${i}`,
        title: `Chat ${i}`,
        updatedAt: i * 100,
        messages: [{ role: "user", text: `Msg ${i}` }],
      })
    }
    expect(list).toHaveLength(MAX_ADVISOR_SESSIONS)
    expect(list[0].id).toBe(`s-${MAX_ADVISOR_SESSIONS + 2}`)

    const afterDelete = deleteAdvisorSession(list, list[0].id)
    expect(afterDelete).toHaveLength(MAX_ADVISOR_SESSIONS - 1)
  })
})
