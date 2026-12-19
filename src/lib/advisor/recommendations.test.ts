import { describe, expect, it } from "vitest"
import {
  defaultNextStudyTerm,
  extractCourseCodes,
  findPlannedTerm,
} from "./recommendations"

describe("advisor course recommendations", () => {
  it("extracts unique UW course codes in order and ignores non-course words", () => {
    const reply =
      "In TERM 125 and LEVEL 300, consider **AMATH 449**, CS 479, and STAT 341. You already took CS 479 or CS 246E."
    expect(extractCourseCodes(reply)).toEqual(["AMATH 449", "CS 479", "STAT 341", "CS 246E"])
  })

  it("caps extracted course codes at 8", () => {
    const reply = "CS 135 CS 136 CS 240 CS 241 CS 245 CS 246 CS 251 CS 341 CS 350 CS 452"
    expect(extractCourseCodes(reply)).toHaveLength(8)
  })

  it("picks the next unlocked study term after currentTerm", () => {
    expect(defaultNextStudyTerm("2B")).toBe("3A")
    expect(defaultNextStudyTerm("4B")).toBe("4B")
    expect(defaultNextStudyTerm("2B", new Set(["3A"]))).toBe("3B")
    expect(defaultNextStudyTerm(null)).toBe("1A")
  })

  it("finds whether a course is already in the degree plan", () => {
    const plan = {
      "3A": [{ code: "CS 341", name: "Algorithms" }],
      "3B": [{ code: "AMATH 449", name: "Neural Networks" }],
    }
    expect(findPlannedTerm(plan, "AMATH 449")).toBe("3B")
    expect(findPlannedTerm(plan, "CS 479")).toBeNull()
  })
})
