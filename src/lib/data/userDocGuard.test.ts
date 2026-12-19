import { describe, expect, it } from "vitest"
import { canWriteUserDoc, LISTENER_LOST_MESSAGE } from "./userDocGuard"

describe("canWriteUserDoc", () => {
  it("allows writes when signed in, not suspended, and listener is healthy", () => {
    expect(
      canWriteUserDoc({ hasUser: true, writesSuspended: false, listenerError: false })
    ).toEqual({ allowed: true })
  })

  it("refuses writes with a reload message when the listener has errored", () => {
    expect(
      canWriteUserDoc({ hasUser: true, writesSuspended: false, listenerError: true })
    ).toEqual({
      allowed: false,
      reason: "listener-error",
      message: LISTENER_LOST_MESSAGE,
    })
  })

  it("refuses writes silently when unauthenticated or writes are suspended", () => {
    expect(
      canWriteUserDoc({ hasUser: false, writesSuspended: false, listenerError: false })
    ).toEqual({ allowed: false, reason: "unauthenticated", message: null })

    expect(
      canWriteUserDoc({ hasUser: true, writesSuspended: true, listenerError: false })
    ).toEqual({ allowed: false, reason: "suspended", message: null })
  })
})
