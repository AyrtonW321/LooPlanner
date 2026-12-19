import { describe, expect, it } from "vitest"
import type { FlowRating } from "../catalog/uwflow"
import type { PrereqClause } from "../prereq/requirements"
import {
  computeHaveBeforeTerm,
  computeTermLoadWarnings,
  findSameTermPrereqs,
  findStackedHardCourses,
  HARD_COURSE_EASY_THRESHOLD,
  isHeavyTerm,
  MAX_RECOMMENDED_COURSES,
} from "./planLoad"

const rating = (easy: number | null, filled = 50): FlowRating => ({
  liked: 0.7,
  useful: 0.7,
  easy,
  filled,
  comments: 5,
})

describe("isHeavyTerm", () => {
  it("flags terms with strictly more than MAX_RECOMMENDED_COURSES", () => {
    expect(MAX_RECOMMENDED_COURSES).toBe(5)
    expect(isHeavyTerm(["A", "B", "C", "D", "E"])).toBe(false)
    expect(isHeavyTerm(["A", "B", "C", "D", "E", "F"])).toBe(true)
  })
})

describe("findStackedHardCourses", () => {
  it("flags two or more courses strictly below HARD_COURSE_EASY_THRESHOLD and skips missing ratings", () => {
    expect(HARD_COURSE_EASY_THRESHOLD).toBe(0.35)
    const ratings = new Map<string, FlowRating | null>([
      ["CS 245", rating(0.34)],
      ["MATH 239", rating(0.28)],
      ["CS 246", rating(0.35)], // boundary: not below 0.35
      ["STAT 230", rating(0.2, 0)], // filled === 0: skip
      ["ENGL 109", null],
    ])

    expect(findStackedHardCourses(["CS 245", "CS 246", "STAT 230", "ENGL 109"], ratings)).toEqual([])
    expect(findStackedHardCourses(["CS 245", "MATH 239", "CS 246"], ratings)).toEqual([
      "CS 245",
      "MATH 239",
    ])
  })
})

describe("findSameTermPrereqs", () => {
  const resolve = (code: string): PrereqClause[] => {
    if (code === "CS 246") return [[[{ code: "CS 136" }]]]
    if (code === "CS 241") return [[[{ code: "CS 138" }], [{ code: "CS 246" }]]]
    return []
  }

  it("flags a prerequisite planned in the same term when not already satisfied earlier", () => {
    expect(findSameTermPrereqs(["CS 136", "CS 246"], new Set(), resolve)).toEqual([
      { course: "CS 246", prereq: "CS 136" },
    ])
  })

  it("does not flag when the prerequisite or an alternate route was completed earlier", () => {
    expect(findSameTermPrereqs(["CS 136", "CS 246"], new Set(["CS 136"]), resolve)).toEqual([])
    expect(findSameTermPrereqs(["CS 246", "CS 241"], new Set(["CS 138"]), resolve)).toEqual([])
  })
})

describe("computeTermLoadWarnings & computeHaveBeforeTerm", () => {
  it("combines heavy-term, stacked-hard, and same-term-prereq warnings", () => {
    const plan = {
      "1A": [{ code: "CS 135", name: "CS 135" }],
      "2A": [
        { code: "CS 136", name: "CS 136" },
        { code: "CS 246", name: "CS 246" },
        { code: "MATH 239", name: "MATH 239" },
        { code: "CS 245", name: "CS 245" },
        { code: "STAT 230", name: "STAT 230" },
        { code: "ECON 101", name: "ECON 101" },
      ],
    }
    const before = computeHaveBeforeTerm(plan, new Set(), new Set())
    expect(before["2A"].has("CS 135")).toBe(true)
    expect(before["2A"].has("CS 136")).toBe(false)

    const ratings = new Map<string, FlowRating | null>([
      ["CS 245", rating(0.3)],
      ["MATH 239", rating(0.25)],
    ])
    const resolve = (code: string): PrereqClause[] =>
      code === "CS 246" ? [[[{ code: "CS 136" }]]] : []

    const warnings = computeTermLoadWarnings({
      term: "2A",
      codes: plan["2A"].map((c) => c.code),
      haveBefore: before["2A"],
      resolve,
      ratings,
    })

    expect(warnings.map((w) => w.kind)).toEqual(["heavy-term", "hard-stack", "same-term-prereq"])
  })
})
