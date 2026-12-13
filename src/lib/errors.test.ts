import { describe, expect, it } from "vitest"
import { authErrorMessage, errorCode, errorMessage } from "./errors"

describe("errorMessage", () => {
  it("reads a message from an Error", () => {
    expect(errorMessage(new Error("boom"))).toBe("boom")
  })
  it("falls back for non-error values", () => {
    expect(errorMessage(null, "fallback")).toBe("fallback")
    expect(errorMessage({}, "fallback")).toBe("fallback")
    expect(errorMessage("x", "fallback")).toBe("fallback")
  })
})

describe("errorCode", () => {
  it("reads a Firebase-style code", () => {
    expect(errorCode({ code: "auth/requires-recent-login" })).toBe("auth/requires-recent-login")
  })
  it("is undefined when absent", () => {
    expect(errorCode(new Error("x"))).toBeUndefined()
    expect(errorCode(null)).toBeUndefined()
  })
})

describe("authErrorMessage", () => {
  const firebaseError = (code: string) => Object.assign(new Error(`Firebase: Error (${code}).`), { code })

  it("gives the same message for a wrong password and an unknown email", () => {
    for (const code of ["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found"]) {
      expect(authErrorMessage(firebaseError(code), "x")).toBe("Email or password is incorrect.")
    }
  })
  it("names a taken email", () => {
    expect(authErrorMessage(firebaseError("auth/email-already-in-use"), "x")).toBe(
      "That email is already in use. Sign in instead."
    )
  })
  it("stays quiet when the user closes the sign-in window", () => {
    expect(authErrorMessage(firebaseError("auth/popup-closed-by-user"), "x")).toBeNull()
    expect(authErrorMessage(firebaseError("auth/cancelled-popup-request"), "x")).toBeNull()
  })
  it("never shows the raw Firebase text", () => {
    expect(authErrorMessage(firebaseError("auth/internal-error"), "Sign-in failed.")).toBe("Sign-in failed.")
    expect(authErrorMessage(null, "Sign-in failed.")).toBe("Sign-in failed.")
    expect(authErrorMessage({ code: "constructor" }, "Sign-in failed.")).toBe("Sign-in failed.")
  })
})
