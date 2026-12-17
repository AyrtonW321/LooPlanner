import { describe, expect, it } from "vitest"
import type { DegreePlan } from "../data/degreePlan"
import { deriveRecord } from "./record"
import { getProgramRequirements } from "./requirements"
import { auditDegreeRequirements, formatWhatsLeftSummary } from "./degreeAudit"

const AMATH_PROGRAM =
  "Applied Mathematics with Scientific Computing and Scientific Machine Learning"

const c = (code: string, grade?: number | null) => ({ code, name: code, grade })

describe("auditDegreeRequirements", () => {
  const req = getProgramRequirements(AMATH_PROGRAM)!

  it("reports all 6 checkable groups unfinished and 3 choose groups for review when none are passed", () => {
    const plan: DegreePlan = {
      "1A": [c("CS 135", 88), c("MATH 135", 74), c("MATH 137", 46)],
      "2A": [c("CS 245"), c("CS 246")],
    }
    const { passedCodes, failedCodes } = deriveRecord(plan, [])
    const audit = auditDegreeRequirements({ requirements: req, passedCodes, failedCodes, plan })

    expect(audit.requirementsLeft).toBe(6)
    expect(audit.notPlannedCount).toBe(6)
    expect(audit.reviewGroups).toHaveLength(3)
    expect(audit.reviewGroups.every((g) => g.needsReview && !g.complete)).toBe(true)
    expect(formatWhatsLeftSummary(audit.requirementsLeft, audit.notPlannedCount)).toBe(
      "6 requirements left, 6 not planned yet"
    )
  })

  it("moves a missing oneOf requirement from not planned to planned in term when added to plan", () => {
    const plan: DegreePlan = {
      "3A": [c("AMATH 250")],
    }
    const { passedCodes, failedCodes } = deriveRecord(plan, [])
    const audit = auditDegreeRequirements({ requirements: req, passedCodes, failedCodes, plan })

    expect(audit.requirementsLeft).toBe(6)
    expect(audit.notPlannedCount).toBe(5)

    const amath250Group = audit.unfinishedCheckable.find(
      (g) => g.kind === "oneOf" && g.options.some((o) => o.code === "AMATH 250")
    )
    expect(amath250Group?.kind).toBe("oneOf")
    if (amath250Group?.kind === "oneOf") {
      expect(amath250Group.plannedOption?.code).toBe("AMATH 250")
      expect(amath250Group.plannedOption?.plannedTerm).toBe("3A")
    }
  })

  it("marks groups complete only when passed and excludes failed courses from credit and planned status", () => {
    const plan: DegreePlan = {
      "1A": [c("AMATH 250", 42)], // failed -> no credit, not planned!
      "1B": [c("CO 250", 81)], // passed -> CO 250/255 complete!
      "2B": [c("MATH 237")], // planned -> MATH 237/247 still unfinished, planned in 2B
      "3A": [c("AMATH 231")], // 1 of 3 in "all" group planned
    }
    const { passedCodes, failedCodes } = deriveRecord(plan, [])
    const audit = auditDegreeRequirements({ requirements: req, passedCodes, failedCodes, plan })

    // 5 unfinished (CO 250/255 is complete)
    expect(audit.requirementsLeft).toBe(5)
    // Only MATH 237/247 is fully planned (AMATH 250 failed so not planned; "all" group still missing 2)
    expect(audit.notPlannedCount).toBe(4)

    const amath250Group = audit.unfinishedCheckable.find(
      (g) => g.kind === "oneOf" && g.options.some((o) => o.code === "AMATH 250")
    )
    expect(amath250Group?.kind).toBe("oneOf")
    if (amath250Group?.kind === "oneOf") {
      expect(amath250Group.plannedOption).toBeNull()
    }

    const allGroup = audit.unfinishedCheckable.find((g) => g.kind === "all")
    expect(allGroup?.kind).toBe("all")
    if (allGroup?.kind === "all") {
      expect(allGroup.allRemainingPlanned).toBe(false)
      expect(allGroup.remaining.find((x) => x.code === "AMATH 231")?.plannedTerm).toBe("3A")
      expect(allGroup.remaining.find((x) => x.code === "AMATH 445")?.plannedTerm).toBeNull()
    }

    // Failed AMATH 250 earns 0 units; CO 250 + MATH 237 + AMATH 231 = 1.5 math units
    expect(audit.mathUnits).toBe(1.5)
    expect(audit.nonMathUnits).toBe(0)
  })

  it("recognizes a planned retake of a previously failed course", () => {
    const plan: DegreePlan = {
      "1A": [c("AMATH 250", 42)],
      "3A": [c("AMATH 250")],
    }
    const { passedCodes, failedCodes } = deriveRecord(plan, [])
    const audit = auditDegreeRequirements({ requirements: req, passedCodes, failedCodes, plan })

    const amath250Group = audit.unfinishedCheckable.find(
      (g) => g.kind === "oneOf" && g.options.some((o) => o.code === "AMATH 250")
    )
    expect(amath250Group?.kind).toBe("oneOf")
    if (amath250Group?.kind === "oneOf") {
      expect(amath250Group.plannedOption?.plannedTerm).toBe("3A")
    }
  })

  it("formats summary text for edge cases", () => {
    expect(formatWhatsLeftSummary(0, 0)).toBe("All tracked course requirements complete")
    expect(formatWhatsLeftSummary(1, 1)).toBe("1 requirement left, 1 not planned yet")
    expect(formatWhatsLeftSummary(3, 0)).toBe("3 requirements left, all planned")
    expect(formatWhatsLeftSummary(5, 3)).toBe("5 requirements left, 3 not planned yet")
  })
})
