import { describe, expect, it } from "vitest"
import {
  expandAdvisorMode,
  isAdvisorFullScreen,
  isAdvisorOpen,
  isLauncherInteractive,
  toggleAdvisorPopup,
} from "./mode"

describe("advisor mode transitions", () => {
  it("reports open and full-screen states accurately", () => {
    expect(isAdvisorOpen("closed")).toBe(false)
    expect(isAdvisorOpen("popup")).toBe(true)
    expect(isAdvisorOpen("full")).toBe(true)

    expect(isAdvisorFullScreen("closed")).toBe(false)
    expect(isAdvisorFullScreen("popup")).toBe(false)
    expect(isAdvisorFullScreen("full")).toBe(true)
  })

  it("toggles between closed and popup from the launcher", () => {
    expect(toggleAdvisorPopup("closed")).toBe("popup")
    expect(toggleAdvisorPopup("popup")).toBe("closed")
    expect(toggleAdvisorPopup("full")).toBe("closed")
  })

  it("expands popup to full screen without affecting other modes", () => {
    expect(expandAdvisorMode("popup")).toBe("full")
    expect(expandAdvisorMode("full")).toBe("full")
    expect(expandAdvisorMode("closed")).toBe("closed")
  })

  it("disables the floating launcher only while full screen", () => {
    expect(isLauncherInteractive("closed")).toBe(true)
    expect(isLauncherInteractive("popup")).toBe(true)
    expect(isLauncherInteractive("full")).toBe(false)
  })
})
