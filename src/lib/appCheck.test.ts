import { describe, expect, it } from "vitest"
import {
  APP_CHECK_ADVISOR_ERROR,
  advisorErrorMessage,
  isAppCheckError,
  resolveAppCheckConfig,
} from "./appCheck"

describe("resolveAppCheckConfig", () => {
  it("disables App Check when site key is missing", () => {
    expect(resolveAppCheckConfig({ useEmulator: "false", siteKey: "" })).toEqual({
      enabled: false,
      siteKey: null,
      debugToken: null,
      useLimitedUseTokens: false,
    })
  })

  it("disables App Check in emulator mode even when a site key is present", () => {
    expect(
      resolveAppCheckConfig({
        useEmulator: "true",
        siteKey: "6Le-site-key",
        debugToken: "true",
      }),
    ).toEqual({
      enabled: false,
      siteKey: null,
      debugToken: null,
      useLimitedUseTokens: false,
    })
  })

  it("enables App Check with limited-use AI tokens when a site key is provided", () => {
    expect(
      resolveAppCheckConfig({
        useEmulator: "false",
        siteKey: " 6Le-real-key ",
      }),
    ).toEqual({
      enabled: true,
      siteKey: "6Le-real-key",
      debugToken: null,
      useLimitedUseTokens: true,
    })
  })

  it("honors debugToken only when isDev is true and ignores it in production", () => {
    expect(
      resolveAppCheckConfig({
        siteKey: "6Le-real-key",
        debugToken: "true",
        isDev: true,
      }).debugToken,
    ).toBe(true)

    expect(
      resolveAppCheckConfig({
        siteKey: "6Le-real-key",
        debugToken: "11111111-2222-3333-4444-555555555555",
        isDev: true,
      }).debugToken,
    ).toBe("11111111-2222-3333-4444-555555555555")

    expect(
      resolveAppCheckConfig({
        siteKey: "6Le-real-key",
        debugToken: "11111111-2222-3333-4444-555555555555",
        isDev: false,
      }).debugToken,
    ).toBeNull()

    expect(
      resolveAppCheckConfig({
        siteKey: "6Le-real-key",
        debugToken: "true",
      }).debugToken,
    ).toBeNull()
  })
})

describe("advisorErrorMessage", () => {
  it("detects Firebase App Check error codes and token rejection messages", () => {
    expect(isAppCheckError({ code: "appCheck/fetch-status-error", message: "403" })).toBe(true)
    expect(isAppCheckError(new Error("Request blocked: invalid App Check token"))).toBe(true)
    expect(isAppCheckError(new Error("reCAPTCHA failed to load"))).toBe(true)
    expect(isAppCheckError(new Error("Network timeout"))).toBe(false)
  })

  it("returns a clear user message for App Check failures and falls back otherwise", () => {
    expect(advisorErrorMessage({ code: "appCheck/throttled", message: "throttled" })).toBe(
      APP_CHECK_ADVISOR_ERROR,
    )
    expect(advisorErrorMessage(new Error("Model overloaded"))).toBe("Model overloaded")
    expect(advisorErrorMessage(null, "Fallback")).toBe("Fallback")
  })
})
