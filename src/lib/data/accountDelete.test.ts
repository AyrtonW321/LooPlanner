import { describe, expect, it } from "vitest"
import { clearLocalAdvisorSession, emailMatchesConfirmation } from "./accountDelete"

describe("emailMatchesConfirmation", () => {
  it("matches case-insensitively with surrounding whitespace trimmed", () => {
    expect(emailMatchesConfirmation("smoke@test.local", "smoke@test.local")).toBe(true)
    expect(emailMatchesConfirmation("  SMOKE@Test.Local ", "smoke@test.local")).toBe(true)
  })

  it("rejects empty, missing, or mismatched emails", () => {
    expect(emailMatchesConfirmation("", "smoke@test.local")).toBe(false)
    expect(emailMatchesConfirmation("other@test.local", "smoke@test.local")).toBe(false)
    expect(emailMatchesConfirmation("smoke@test.local", "")).toBe(false)
    expect(emailMatchesConfirmation("smoke@test.local", null)).toBe(false)
  })
})

describe("clearLocalAdvisorSession", () => {
  it("removes advisor chat and teaser keys from storage", () => {
    const removed: string[] = []
    clearLocalAdvisorSession({ removeItem: (k) => removed.push(k) })
    expect(removed).toEqual(["advisor-chat", "advisor-teaser-seen"])
  })
})
