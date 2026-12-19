import { describe, expect, it } from "vitest"
import {
  conflictFreeCombos,
  findConflicts,
  MAX_SECTIONS_PER_SLOT,
  meetingsOverlap,
} from "./conflicts"
import type { TimetableEntry } from "./timetable"
import type { DayIndex, Section } from "../catalog/courses"

const entry = (sectionId: string, code: string, day: DayIndex, start: number, end: number): TimetableEntry => ({
  sectionId,
  code,
  title: code,
  type: "LEC",
  section: "001",
  termCode: "1265",
  instructor: "Staff",
  meetings: [{ day, start, end, location: "MC" }],
})

describe("meetingsOverlap", () => {
  it("overlaps on the same day with intersecting times", () => {
    expect(meetingsOverlap({ day: 0, start: 600, end: 700, location: "" }, { day: 0, start: 650, end: 720, location: "" })).toBe(true)
  })
  it("does not overlap on different days", () => {
    expect(meetingsOverlap({ day: 0, start: 600, end: 700, location: "" }, { day: 1, start: 600, end: 700, location: "" })).toBe(false)
  })
  it("does not overlap when adjacent (end == start)", () => {
    expect(meetingsOverlap({ day: 0, start: 600, end: 700, location: "" }, { day: 0, start: 700, end: 800, location: "" })).toBe(false)
  })
})

describe("findConflicts", () => {
  it("flags overlapping entries", () => {
    const r = findConflicts([entry("a", "CS 136", 0, 600, 700), entry("b", "MATH 237", 0, 650, 750)])
    expect(r.sectionIds).toEqual(new Set(["a", "b"]))
    expect(r.pairs).toHaveLength(1)
  })
  it("reports no conflicts for a clean schedule", () => {
    const r = findConflicts([entry("a", "CS 136", 0, 600, 700), entry("b", "MATH 237", 0, 700, 800)])
    expect(r.pairs).toHaveLength(0)
  })
})

const section = (id: string, day: DayIndex, start: number, end: number): Section => ({
  id,
  type: "LEC",
  section: id,
  instructor: "Staff",
  enrolled: 0,
  capacity: 100,
  meetings: [{ day, start, end, location: "MC" }],
})

describe("conflictFreeCombos", () => {
  it("finds a combination avoiding the clash", () => {
    const res = conflictFreeCombos([
      { code: "A", title: "A", sections: [section("A1", 0, 600, 700)] },
      { code: "B", title: "B", sections: [section("B1", 0, 600, 700), section("B2", 0, 700, 800)] },
    ])
    expect(res.exhausted).toBe(false)
    expect(res.truncatedSlots).toEqual([])
    expect(res.combos.length).toBeGreaterThan(0)
    // Every returned combo must be internally conflict-free.
    for (const combo of res.combos) {
      const ids = combo.map((c) => c.section.id)
      expect(ids).toContain("A1")
      expect(ids).toContain("B2") // B1 clashes with A1, so B2 must be chosen
    }
  })

  it("returns nothing when no combination works", () => {
    const res = conflictFreeCombos([
      { code: "A", title: "A", sections: [section("A1", 0, 600, 700)] },
      { code: "B", title: "B", sections: [section("B1", 0, 630, 730)] },
    ])
    expect(res.combos).toHaveLength(0)
    expect(res.exhausted).toBe(false)
  })

  it("stops at the step budget on an impossible large search without freezing", () => {
    // 7 courses with 12 non-overlapping sections each across Mon-Thu, plus 1 course
    // whose 12 sections all clash with the exact same time as one of the earlier slots'
    // mandatory day? Even simpler: 7 courses with 12 sections each that don't clash
    // with each other (different non-overlapping slots per course? No — to force deep
    // backtracking, courses 0..5 share 12 distinct time slots (permutations), and
    // course 6 occupies ALL 12 of those time slots so every leaf fails!).
    const all12 = Array.from({ length: 12 }, (_, idx) => ({
      day: (idx % 5) as DayIndex,
      start: 500 + Math.floor(idx / 5) * 100,
      end: 560 + Math.floor(idx / 5) * 100,
      location: "MC",
    }))
    const makeCourse = (i: number) => ({
      code: `C ${100 + i}`,
      title: `Course ${i}`,
      sections: all12.map((m, j) => ({
        id: `C${i}-${j}`,
        type: "LEC",
        section: String(j + 1).padStart(3, "0"),
        instructor: "Staff",
        enrolled: 0,
        capacity: 100,
        meetings: [m],
      })),
    })
    // Last course has 12 sections, each meeting across ALL 12 time slots, so it always clashes!
    const impossibleLast = {
      code: "Z 999",
      title: "Impossible",
      sections: Array.from({ length: 12 }, (_, j) => ({
        id: `Z-${j}`,
        type: "LEC",
        section: String(j + 1).padStart(3, "0"),
        instructor: "Staff",
        enrolled: 0,
        capacity: 100,
        meetings: all12,
      })),
    }

    const courses = [0, 1, 2, 3, 4, 5, 6].map(makeCourse).concat(impossibleLast)
    const res = conflictFreeCombos(courses, 3)
    expect(res.combos).toEqual([])
    expect(res.exhausted).toBe(true)
  })

  it("reports truncated slots when a component has more than MAX_SECTIONS_PER_SLOT sections", () => {
    const manySections = Array.from({ length: MAX_SECTIONS_PER_SLOT + 3 }, (_, i) =>
      section(`S${i}`, (i % 5) as DayIndex, 500 + Math.floor(i / 5) * 60, 550 + Math.floor(i / 5) * 60),
    )
    const res = conflictFreeCombos([{ code: "CS 136", title: "CS 136", sections: manySections }], 2)
    expect(res.combos.length).toBeGreaterThan(0)
    expect(res.truncatedSlots).toEqual([
      { code: "CS 136", type: "LEC", total: MAX_SECTIONS_PER_SLOT + 3, checked: MAX_SECTIONS_PER_SLOT },
    ])
  })
})
