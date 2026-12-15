import { describe, expect, it } from "vitest"
import { estimateCredit, formatPrereqClause, isMathCourse, statusForClauses } from "./requirements"

describe("statusForClauses", () => {
  const have = (...codes: string[]) => new Set(codes)

  it("is met with no clauses", () => {
    expect(statusForClauses([], have())).toBe("met")
  })

  it("is met when a plain alternative is satisfied", () => {
    expect(statusForClauses([[[{ code: "MATH 137" }], [{ code: "MATH 147" }]]], have("MATH 137"))).toBe("met")
  })

  it("does not flag an OR alternative you didn't take", () => {
    // Have 137, don't have 147 — still met (they're alternatives).
    const clause = [[[{ code: "MATH 137" }], [{ code: "MATH 147" }]]]
    expect(statusForClauses(clause, have("MATH 137"))).toBe("met")
  })

  it("is yellow when satisfied only via a grade-required alternative", () => {
    const clause = [[[{ code: "MATH 136", minGrade: 60 }], [{ code: "MATH 146" }]]]
    expect(statusForClauses(clause, have("MATH 136"))).toBe("grade")
  })

  it("is missing when no alternative is satisfied", () => {
    const clause = [[[{ code: "MATH 137" }], [{ code: "MATH 147" }]]]
    expect(statusForClauses(clause, have())).toBe("missing")
  })

  it("ANDs clauses: missing if any clause unsatisfied", () => {
    const clauses = [[[{ code: "MATH 136" }]], [[{ code: "MATH 138" }]]]
    expect(statusForClauses(clauses, have("MATH 136"))).toBe("missing")
    expect(statusForClauses(clauses, have("MATH 136", "MATH 138"))).toBe("met")
  })

  it("checks known grades against the cutoff", () => {
    const clause = [[[{ code: "MATH 136", minGrade: 60 }], [{ code: "MATH 146" }]]]
    // Completed with a passing grade → met (green).
    expect(statusForClauses(clause, have("MATH 136"), new Map([["MATH 136", 75]]))).toBe("met")
    // Completed but below the cutoff, no other alternative → missing (red).
    expect(statusForClauses(clause, have("MATH 136"), new Map([["MATH 136", 55]]))).toBe("missing")
    // Have it but grade unknown → grade (yellow).
    expect(statusForClauses(clause, have("MATH 136"))).toBe("grade")
  })

  it("requires every course in a route but accepts any complete route", () => {
    const clauses = [[
      [{ code: "CS 246" }, { code: "CS 136L" }],
      [{ code: "CS 138" }],
    ]]
    expect(statusForClauses(clauses, have("CS 246"))).toBe("missing")
    expect(statusForClauses(clauses, have("CS 246", "CS 136L"))).toBe("met")
    expect(statusForClauses(clauses, have("CS 138"))).toBe("met")
  })

  it("reports a grade only when a complete route is waiting on a mark", () => {
    const clauses = [[
      [{ code: "CS 136L" }, { code: "CS 136", minGrade: 85 }],
      [{ code: "CS 138" }],
    ]]
    expect(statusForClauses(clauses, have("CS 136L", "CS 136"))).toBe("grade")
    expect(statusForClauses(clauses, have("CS 136L", "CS 136"), new Map([["CS 136", 70]]))).toBe("missing")
    expect(statusForClauses(clauses, have("CS 136L", "CS 136", "CS 138"), new Map([["CS 136", 70]]))).toBe("met")
  })
})

describe("credit helpers", () => {
  it("treats labs as 0.25 units", () => {
    expect(estimateCredit("CS 136L")).toBe(0.25)
    expect(estimateCredit("CS 136")).toBe(0.5)
  })

  it("classifies math vs non-math subjects", () => {
    expect(isMathCourse("AMATH 231")).toBe(true)
    expect(isMathCourse("ENGL 109")).toBe(false)
  })
})

describe("formatPrereqClause", () => {
  it("joins routes with or and groups the courses required by a route", () => {
    const clause = [
      [{ code: "CS 146" }, { code: "CS 136L" }],
      [{ code: "CS 138", minGrade: 60 }],
    ]
    expect(formatPrereqClause(clause, "+")).toBe("(CS 146 + CS 136L) or CS 138 ≥60%")
    expect(formatPrereqClause(clause)).toBe("(CS 146 and CS 136L) or CS 138 ≥60%")
  })
})
