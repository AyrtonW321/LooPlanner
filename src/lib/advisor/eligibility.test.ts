import { describe, expect, it } from "vitest"
import { evaluateAdvisorEligibility } from "./eligibility"

describe("evaluateAdvisorEligibility", () => {
  it("returns unknown with a plain note when prereq index is not ready and no hand rule exists", () => {
    const loading = evaluateAdvisorEligibility({
      code: "CS 341",
      indexReady: false,
      indexFailed: false,
      clauses: [],
      hasHandRule: false,
      passedCodes: new Set(),
      bestGrades: new Map(),
    })
    expect(loading.status).toBe("unknown")
    expect(loading.note).toContain("still loading")

    const failed = evaluateAdvisorEligibility({
      code: "CS 341",
      indexReady: false,
      indexFailed: true,
      clauses: [],
      hasHandRule: false,
      passedCodes: new Set(),
      bestGrades: new Map(),
    })
    expect(failed.status).toBe("unknown")
    expect(failed.note).toContain("failed to load")
  })

  it("still evaluates hand-curated rules while the catalog index is loading", () => {
    const res = evaluateAdvisorEligibility({
      code: "AMATH 250",
      indexReady: false,
      indexFailed: false,
      clauses: [[[{ code: "MATH 138" }]]],
      hasHandRule: true,
      passedCodes: new Set(),
      bestGrades: new Map(),
    })
    expect(res.status).toBe("missing")
    expect(res.prerequisites).toEqual(["MATH 138"])
  })

  it("returns met when the catalog index is ready and no prerequisites exist", () => {
    const res = evaluateAdvisorEligibility({
      code: "ENGL 109",
      indexReady: true,
      indexFailed: false,
      clauses: [],
      hasHandRule: false,
      passedCodes: new Set(),
      bestGrades: new Map(),
    })
    expect(res.status).toBe("met")
  })
})
