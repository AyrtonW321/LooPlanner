import { describe, expect, it } from "vitest"
import type { ErrorEvent } from "@sentry/react"
import { hashUserId, resolveMonitoringConfig, scrub } from "./monitoring"

describe("resolveMonitoringConfig", () => {
  it("disables monitoring when DSN is missing or in emulator mode", () => {
    expect(resolveMonitoringConfig({ dsn: "" }).enabled).toBe(false)
    expect(
      resolveMonitoringConfig({
        dsn: "https://abc@o1.ingest.sentry.io/1",
        useEmulator: "true",
      }).enabled,
    ).toBe(false)
  })

  it("enables monitoring with low trace sample rate when DSN is set outside emulator", () => {
    const config = resolveMonitoringConfig({
      dsn: " https://abc@o1.ingest.sentry.io/1 ",
      useEmulator: "false",
      environment: "production",
      release: "1.2.3",
    })
    expect(config).toEqual({
      enabled: true,
      dsn: "https://abc@o1.ingest.sentry.io/1",
      environment: "production",
      release: "1.2.3",
      tracesSampleRate: 0.1,
    })
  })
})

describe("scrub", () => {
  it("strips user PII while keeping only hashed user id", () => {
    const event: ErrorEvent = {
      type: undefined,
      user: {
        id: "hashed-uid-123",
        email: "student@uwaterloo.ca",
        username: "student",
        ip_address: "127.0.0.1",
      },
      request: {
        url: "https://app.example.com/api/uw/Courses/1261",
        data: { degreePlan: { "1A": ["CS 135"] }, grades: { "CS 135": 92 } },
        cookies: { session: "secret" },
        headers: {
          Authorization: "Bearer secret-jwt",
          "X-Firebase-AppCheck": "secret-appcheck",
          Accept: "application/json",
        },
      },
      extra: {
        name: "Jane Doe",
        displayName: "Jane",
        email: "jane@uwaterloo.ca",
        grades: { "CS 135": 90 },
        degreePlan: { "2A": ["CS 246"] },
        completed: [{ code: "MATH 135", grade: 88 }],
        timetable: [{ code: "CS 246" }],
        safeHint: "contact jane@uwaterloo.ca for help",
        componentStack: "at TimetablePage",
      },
      breadcrumbs: [
        {
          message: "Signed in as jane@uwaterloo.ca",
          data: { body: "{\"grade\":95}", status: 500 },
        },
      ],
      exception: {
        values: [{ value: "Failed for jane@uwaterloo.ca" }],
      },
    }

    const cleaned = scrub(event)

    expect(cleaned.user).toEqual({ id: "hashed-uid-123" })
    expect(cleaned.request?.data).toBeUndefined()
    expect(cleaned.request?.cookies).toBeUndefined()
    expect(cleaned.request?.headers).toEqual({ Accept: "application/json" })
    expect(cleaned.extra).toEqual({
      safeHint: "contact [redacted-email] for help",
      componentStack: "at TimetablePage",
    })
    expect(cleaned.breadcrumbs?.[0].message).toBe("Signed in as [redacted-email]")
    expect(cleaned.breadcrumbs?.[0].data).toEqual({ status: 500 })
    expect(cleaned.exception?.values?.[0].value).toBe("Failed for [redacted-email]")
  })

  it("drops user object completely when no id is present", () => {
    const cleaned = scrub({
      type: undefined,
      user: { email: "only@uwaterloo.ca" },
    })
    expect(cleaned.user).toBeUndefined()
  })
})

describe("hashUserId", () => {
  it("produces a deterministic 64-char SHA-256 hex digest different from the raw uid", async () => {
    const a = await hashUserId("firebase-uid-abc")
    const b = await hashUserId("firebase-uid-abc")
    const c = await hashUserId("firebase-uid-xyz")
    expect(a).toMatch(/^[0-9a-f]{64}$/)
    expect(a).toBe(b)
    expect(a).not.toBe(c)
    expect(a).not.toContain("firebase-uid-abc")
  })
})
