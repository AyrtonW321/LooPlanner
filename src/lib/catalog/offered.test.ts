import { describe, expect, it } from "vitest"
import { slotsFromTerms } from "../data/coopSequences"
import {
  checkCourseSeasonMismatch,
  computeTermSeasonWarnings,
  deriveTermSeasons,
  formatUsuallyOffered,
  loadOfferedSeasons,
  pickLatestThreeTerms,
  reduceOfferedSeasons,
  seasonFromTerm,
} from "./offered"

describe("seasonFromTerm", () => {
  it("parses UW 4-digit term codes and falls back to term name", () => {
    expect(seasonFromTerm({ termCode: "1261", name: "Winter 2026" })).toBe("Winter")
    expect(seasonFromTerm({ termCode: "1255", name: "Spring 2025" })).toBe("Spring")
    expect(seasonFromTerm({ termCode: "1259", name: "Fall 2025" })).toBe("Fall")
    expect(seasonFromTerm({ termCode: "MOCK", name: "Fall 2025 (Sample)" })).toBe("Fall")
    expect(seasonFromTerm({ termCode: "MOCK", name: "Sample term" })).toBeNull()
  })
})

describe("pickLatestThreeTerms", () => {
  it("picks the most recent Fall, Winter, and Spring at or before currentTermCode", () => {
    const terms = [
      { termCode: "1249", name: "Fall 2024" },
      { termCode: "1251", name: "Winter 2025" },
      { termCode: "1255", name: "Spring 2025" },
      { termCode: "1259", name: "Fall 2025" },
      { termCode: "1261", name: "Winter 2026" },
      { termCode: "1265", name: "Spring 2026" },
    ]
    expect(pickLatestThreeTerms(terms, "1261")).toEqual([
      { season: "Fall", termCode: "1259" },
      { season: "Winter", termCode: "1261" },
      { season: "Spring", termCode: "1255" },
    ])
  })

  it("falls back to later terms when a season has no term at or before currentTermCode", () => {
    const terms = [
      { termCode: "1261", name: "Winter 2026" },
      { termCode: "1265", name: "Spring 2026" },
      { termCode: "1269", name: "Fall 2026" },
    ]
    expect(pickLatestThreeTerms(terms, "1261")).toEqual([
      { season: "Fall", termCode: "1269" },
      { season: "Winter", termCode: "1261" },
      { season: "Spring", termCode: "1265" },
    ])
  })
})

describe("reduceOfferedSeasons", () => {
  it("reduces three term course lists to compact code -> sorted unique seasons", () => {
    const map = reduceOfferedSeasons([
      {
        season: "Winter",
        courses: [
          { subjectCode: "CS", catalogNumber: "245" },
          { subjectCode: "CS", catalogNumber: "245" },
          { subjectCode: "CS", catalogNumber: "136" },
        ],
      },
      {
        season: "Fall",
        courses: [{ subjectCode: "CS", catalogNumber: "245" }],
      },
      {
        season: "Spring",
        courses: [{ subjectCode: "CS", catalogNumber: "136" }],
      },
    ])
    expect(map).toEqual({
      "CS 245": ["Fall", "Winter"],
      "CS 136": ["Winter", "Spring"],
    })
  })
})

describe("deriveTermSeasons", () => {
  it("derives calendar seasons for Math Sequence 1 anchored to gradTerm", () => {
    const seq1 = slotsFromTerms("S S W S W S W S W S W S W S")
    expect(deriveTermSeasons(seq1, "Winter")).toEqual({
      "1A": "Fall",
      "1B": "Winter",
      "2A": "Fall",
      "2B": "Spring",
      "3A": "Winter",
      "3B": "Fall",
      "4A": "Spring",
      "4B": "Winter",
    })
    expect(deriveTermSeasons(seq1, "Spring")).toEqual({
      "1A": "Winter",
      "1B": "Spring",
      "2A": "Winter",
      "2B": "Fall",
      "3A": "Spring",
      "3B": "Winter",
      "4A": "Fall",
      "4B": "Spring",
    })
  })

  it("handles sequences with off terms (e.g. Sequence 3)", () => {
    const seq3 = slotsFromTerms("S S O S W S W S W S W S W W S")
    const seasons = deriveTermSeasons(seq3, "Spring")
    expect(seasons["1A"]).toBe("Fall")
    expect(seasons["1B"]).toBe("Winter")
    expect(seasons["2A"]).toBe("Fall")
    expect(seasons["4B"]).toBe("Spring")
  })

  it("returns empty map when seasons cannot be determined without guessing", () => {
    const seq1 = slotsFromTerms("S S W S W S W S W S W S W S")
    const regular = slotsFromTerms("S S S S S S S S")
    expect(deriveTermSeasons(seq1, "")).toEqual({})
    expect(deriveTermSeasons(seq1, undefined)).toEqual({})
    expect(deriveTermSeasons([], "Spring")).toEqual({})
    expect(deriveTermSeasons(regular, "Spring")).toEqual({})
  })
})

describe("season mismatch warnings", () => {
  const offered = {
    "CS 245": ["Fall", "Winter"] as ("Fall" | "Winter" | "Spring")[],
    "CS 246": ["Fall", "Winter", "Spring"] as ("Fall" | "Winter" | "Spring")[],
  }

  it("formats usual offering seasons canonically", () => {
    expect(formatUsuallyOffered(["Winter", "Fall"])).toBe("Fall, Winter")
    expect(formatUsuallyOffered([])).toBeNull()
    expect(formatUsuallyOffered(undefined)).toBeNull()
  })

  it("warns only when planned in a season outside usual offerings and avoids 'not offered'", () => {
    expect(
      checkCourseSeasonMismatch({ code: "CS 245", term: "2A", termSeason: "Winter", offered })
    ).toBeNull()
    expect(
      checkCourseSeasonMismatch({ code: "CS 245", term: "2B", termSeason: "Fall", offered })
    ).toBeNull()

    const warn = checkCourseSeasonMismatch({ code: "CS 245", term: "3A", termSeason: "Spring", offered })
    expect(warn).not.toBeNull()
    expect(warn?.kind).toBe("season-mismatch")
    expect(warn?.title).toContain("usually")
    expect(warn?.detail).toContain("last seen")
    expect(`${warn?.title} ${warn?.detail}`.toLowerCase()).not.toContain("not offered")
  })

  it("skips unknown courses and unknown term seasons", () => {
    expect(
      checkCourseSeasonMismatch({ code: "UNKNOWN 100", term: "3A", termSeason: "Spring", offered })
    ).toBeNull()
    expect(
      checkCourseSeasonMismatch({ code: "CS 245", term: "3A", termSeason: undefined, offered })
    ).toBeNull()
    expect(
      computeTermSeasonWarnings({ term: "3A", codes: ["CS 245", "CS 246"], termSeason: "Spring", offered })
    ).toHaveLength(1)
  })

  it("returns an empty offering map when the live UW API is not configured", async () => {
    await expect(loadOfferedSeasons()).resolves.toEqual({})
  })
})
