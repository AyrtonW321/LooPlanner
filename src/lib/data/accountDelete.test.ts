import { describe, expect, it } from "vitest"
import {
  clearLocalAdvisorSession,
  emailMatchesConfirmation,
  isRecentSignIn,
  RECENT_LOGIN_MAX_AGE_MS,
  RecentLoginRequiredError,
} from "./accountDelete"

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

describe("isRecentSignIn", () => {
  const now = Date.parse("2026-12-19T20:10:00Z")

  it("accepts sign-ins within the 5-minute window", () => {
    expect(isRecentSignIn("2026-12-19T20:09:30Z", now)).toBe(true)
    expect(isRecentSignIn("Sat, 19 Dec 2026 20:05:00 GMT", now)).toBe(true)
    expect(isRecentSignIn(now - RECENT_LOGIN_MAX_AGE_MS, now)).toBe(true)
  })

  it("rejects stale, missing, or unparseable authTime values", () => {
    expect(isRecentSignIn("2026-12-19T20:04:59Z", now)).toBe(false)
    expect(isRecentSignIn(now - RECENT_LOGIN_MAX_AGE_MS - 1, now)).toBe(false)
    expect(isRecentSignIn(null, now)).toBe(false)
    expect(isRecentSignIn(undefined, now)).toBe(false)
    expect(isRecentSignIn("", now)).toBe(false)
    expect(isRecentSignIn("not-a-date", now)).toBe(false)
  })

  it("exposes auth/requires-recent-login code on RecentLoginRequiredError", () => {
    const err = new RecentLoginRequiredError()
    expect(err.code).toBe("auth/requires-recent-login")
  })
})

describe("clearLocalAdvisorSession", () => {
  it("removes advisor chat and teaser keys from storage", () => {
    const removed: string[] = []
    clearLocalAdvisorSession({ removeItem: (k) => removed.push(k) })
    expect(removed).toEqual(["advisor-chat", "advisor-teaser-seen"])
  })
})
