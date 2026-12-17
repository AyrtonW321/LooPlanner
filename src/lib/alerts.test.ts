import { describe, expect, it } from "vitest"
import { badgeLabel, computeAlerts } from "./alerts"
import type { DegreePlan } from "./data/degreePlan"
import type { CompletedCourse } from "./data/completed"
import { statusForClauses, type PrereqClause } from "./prereq/requirements"
import { deriveRecord } from "./prereq/record"

const c = (code: string) => ({ code, name: code })
const noPrereqs = () => [] as PrereqClause[]

describe("computeAlerts", () => {
  it("returns nothing without a current term", () => {
    const plan: DegreePlan = { "1A": [c("CS 135")] }
    expect(computeAlerts({ plan, completed: [], currentTerm: "", resolve: noPrereqs })).toEqual([])
  })

  it("flags missing grades for completed terms only", () => {
    const plan: DegreePlan = { "1A": [c("CS 135")], "2A": [c("CS 246")] }
    const alerts = computeAlerts({ plan, completed: [], currentTerm: "2A", resolve: noPrereqs })
    // 1A is completed (needs grade); 2A is current (does not).
    expect(alerts.some((a) => a.kind === "missing-grade" && a.detail.includes("CS 135"))).toBe(true)
    expect(alerts.some((a) => a.detail.includes("CS 246"))).toBe(false)
  })

  it("flags a failed course with no planned retake", () => {
    const plan: DegreePlan = { "1A": [c("CS 135")] }
    const completed: CompletedCourse[] = [{ code: "CS 135", grade: 39 }]
    const alerts = computeAlerts({ plan, completed, currentTerm: "2A", resolve: noPrereqs })
    expect(alerts.some((a) => a.kind === "failed" && a.detail.includes("CS 135"))).toBe(true)
  })

  it("does not flag a failed course when a retake is planned in the future", () => {
    const plan: DegreePlan = { "1A": [c("CS 135")], "2A": [c("CS 135")] }
    const completed: CompletedCourse[] = [{ code: "CS 135", grade: 39 }]
    const alerts = computeAlerts({ plan, completed, currentTerm: "2A", resolve: noPrereqs })
    expect(alerts.some((a) => a.kind === "failed")).toBe(false)
  })

  it("flags a prerequisite grade shortfall (have 59, need 60)", () => {
    const plan: DegreePlan = { "2A": [c("MATH 235")] }
    const completed: CompletedCourse[] = [{ code: "MATH 136", grade: 59 }]
    const resolve = (code: string): PrereqClause[] =>
      code === "MATH 235" ? [[[{ code: "MATH 136", minGrade: 60 }]]] : []
    const alerts = computeAlerts({ plan, completed, currentTerm: "2A", resolve })
    expect(alerts.some((a) => a.kind === "prereq-grade" && a.detail.includes("≥ 60%"))).toBe(true)
  })

  it("does not flag a low-grade route when another complete route is met", () => {
    const plan: DegreePlan = { "2A": [c("CS 241")] }
    const completed: CompletedCourse[] = [
      { code: "CS 246", grade: 70 },
      { code: "CS 136L", grade: 70 },
      { code: "CS 136", grade: 70 },
    ]
    const resolve = (code: string): PrereqClause[] =>
      code === "CS 241"
        ? [[
            [{ code: "CS 138" }],
            [{ code: "CS 246" }, { code: "CS 136L" }],
            [{ code: "CS 136L" }, { code: "CS 136", minGrade: 85 }],
          ]]
        : []
    const record = deriveRecord(plan, completed)
    expect(statusForClauses(resolve("CS 241"), record.passedCodes, record.bestGrades)).toBe("met")
    const alerts = computeAlerts({ plan, completed, currentTerm: "2A", resolve })
    expect(alerts.some((alert) => alert.kind === "prereq-grade")).toBe(false)
  })

  it("does not flag a low mark when another route is passed but has no mark recorded", () => {
    const plan: DegreePlan = { "2A": [c("CS 241")] }
    const completed: CompletedCourse[] = [
      { code: "CS 138", grade: null }, // credit, no mark
      { code: "CS 136", grade: 70 },
    ]
    const resolve = (code: string): PrereqClause[] =>
      code === "CS 241" ? [[[{ code: "CS 138", minGrade: 60 }], [{ code: "CS 136", minGrade: 85 }]]] : []
    const record = deriveRecord(plan, completed)
    expect(statusForClauses(resolve("CS 241"), record.passedCodes, record.bestGrades)).toBe("grade")
    const alerts = computeAlerts({ plan, completed, currentTerm: "2A", resolve })
    expect(alerts.some((alert) => alert.kind === "prereq-grade")).toBe(false)
  })

  it("emits load warnings only for non-completed terms", () => {
    const six = [c("A 101"), c("B 101"), c("C 101"), c("D 101"), c("E 101"), c("F 101")]
    const plan: DegreePlan = {
      "1A": six.map((x) => ({ ...x, grade: 80 })), // completed: no load warning
      "2A": six, // current: heavy term warning
    }
    const alerts = computeAlerts({ plan, completed: [], currentTerm: "2A", resolve: noPrereqs })
    expect(alerts.filter((a) => a.kind === "heavy-term").map((a) => a.term)).toEqual(["2A"])
  })

  it("emits stacked-hard and same-term-prereq alerts in computeAlerts", () => {
    const plan: DegreePlan = {
      "2A": [c("CS 136"), c("CS 246"), c("MATH 239")],
    }
    const resolve = (code: string): PrereqClause[] =>
      code === "CS 246" ? [[[{ code: "CS 136" }]]] : []
    const ratings = new Map([
      ["CS 246", { liked: 0.7, useful: 0.9, easy: 0.3, filled: 100, comments: 10 }],
      ["MATH 239", { liked: 0.6, useful: 0.8, easy: 0.25, filled: 80, comments: 8 }],
    ])
    const alerts = computeAlerts({ plan, completed: [], currentTerm: "2A", resolve, ratings })
    expect(alerts.some((a) => a.kind === "hard-stack")).toBe(true)
    expect(alerts.some((a) => a.kind === "same-term-prereq" && a.detail.includes("CS 246"))).toBe(true)
  })

  it("emits season-mismatch alerts only for non-completed terms when outside usual seasons", () => {
    const plan: DegreePlan = {
      "1A": [{ ...c("CS 245"), grade: 80 }], // completed Spring: ignored
      "2A": [c("CS 245")], // Winter: offered -> no warning
      "3A": [c("CS 245")], // Spring: not in [Fall, Winter] -> warning
    }
    const alerts = computeAlerts({
      plan,
      completed: [],
      currentTerm: "2A",
      resolve: noPrereqs,
      termSeasons: { "1A": "Spring", "2A": "Winter", "3A": "Spring" },
      offered: { "CS 245": ["Fall", "Winter"] },
    })
    const seasonAlerts = alerts.filter((a) => a.kind === "season-mismatch")
    expect(seasonAlerts).toHaveLength(1)
    expect(seasonAlerts[0].term).toBe("3A")
    expect(seasonAlerts[0].detail).toContain("last seen")
  })
})

describe("badgeLabel", () => {
  it("formats the notification count", () => {
    expect(badgeLabel(0)).toBe("")
    expect(badgeLabel(1)).toBe("1")
    expect(badgeLabel(9)).toBe("9")
    expect(badgeLabel(12)).toBe("9+")
  })
})
