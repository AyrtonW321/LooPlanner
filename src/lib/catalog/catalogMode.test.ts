import { describe, expect, it } from "vitest"
import { isScheduleNotFoundError, shouldShowSampleDataBanner } from "./catalogMode"
import { UwApiError } from "./uwapi"

describe("shouldShowSampleDataBanner", () => {
  it("shows only in production builds when the live UW API is off", () => {
    expect(shouldShowSampleDataBanner({ isProd: true, useApi: false })).toBe(true)
    expect(shouldShowSampleDataBanner({ isProd: true, useApi: true })).toBe(false)
    expect(shouldShowSampleDataBanner({ isProd: false, useApi: false })).toBe(false)
    expect(shouldShowSampleDataBanner({ isProd: false, useApi: true })).toBe(false)
  })
})

describe("isScheduleNotFoundError", () => {
  it("matches only UwApiError with HTTP 404", () => {
    expect(isScheduleNotFoundError(new UwApiError("Not found", 404))).toBe(true)
    expect(isScheduleNotFoundError(new UwApiError("Unauthorized", 401))).toBe(false)
    expect(isScheduleNotFoundError(new UwApiError("App Check failed", 403))).toBe(false)
    expect(isScheduleNotFoundError(new UwApiError("Rate limited", 429))).toBe(false)
    expect(isScheduleNotFoundError(new Error("Network failure"))).toBe(false)
  })
})
