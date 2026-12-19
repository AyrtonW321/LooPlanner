import { describe, expect, it } from "vitest"
import {
  isAdvisorOpen,
  isAdvisorRoute,
  showAdvisorLauncher,
  toggleAdvisorPopup,
} from "./mode"

describe("advisor mode transitions", () => {
  it("reports open state accurately", () => {
    expect(isAdvisorOpen("closed")).toBe(false)
    expect(isAdvisorOpen("popup")).toBe(true)
  })

  it("toggles between closed and popup from the launcher", () => {
    expect(toggleAdvisorPopup("closed")).toBe("popup")
    expect(toggleAdvisorPopup("popup")).toBe("closed")
  })

  it("hides the floating launcher on /app/advisor routes only", () => {
    expect(isAdvisorRoute("/app/advisor")).toBe(true)
    expect(isAdvisorRoute("/app/advisor/123")).toBe(true)
    expect(isAdvisorRoute("/app/advisory")).toBe(false)
    expect(isAdvisorRoute("/app/courses")).toBe(false)

    expect(showAdvisorLauncher("/app/advisor")).toBe(false)
    expect(showAdvisorLauncher("/app")).toBe(true)
    expect(showAdvisorLauncher("/app/planner")).toBe(true)
  })
})
