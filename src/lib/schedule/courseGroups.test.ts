import { describe, expect, it } from "vitest"
import type { TimetableEntry } from "./timetable"
import { groupEntriesByCourse, sectionLabel } from "./courseGroups"

const entry = (code: string, section: string, type = "LEC"): TimetableEntry => ({
  sectionId: `${code}-${section}`,
  code,
  title: `${code} title`,
  type,
  section,
  termCode: "202609",
  term: "1A",
  instructor: "Staff",
  meetings: [],
})

describe("timetable course groups", () => {
  it("groups all sections under one course while preserving course order", () => {
    const grouped = groupEntriesByCourse([
      entry("CS 136", "001"),
      entry("MATH 135", "002"),
      entry("CS 136", "101", "TUT"),
    ])
    expect(grouped.map(({ code, entries }) => [code, entries.length])).toEqual([
      ["CS 136", 2], ["MATH 135", 1],
    ])
  })

  it("formats live and mock section labels without repeating the type", () => {
    expect(sectionLabel(entry("CS 136", "001", "LEC"))).toBe("LEC 001")
    expect(sectionLabel(entry("CS 136", "TUT 102", "TUT"))).toBe("TUT 102")
  })
})
