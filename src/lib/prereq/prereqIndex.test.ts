import { describe, expect, it } from "vitest"
import { PREREQS } from "./requirements"
import { buildPrereqIndex } from "./prereqIndex"

describe("buildPrereqIndex", () => {
  it("adds reverse edges for each course in every route and keeps hand overrides", () => {
    const index = buildPrereqIndex([
      {
        code: "CS 241",
        requirements: "Prereq: CS 138 or (CS 246/246E and CS 136L)",
      },
      { code: "CS 371", requirements: "Prereq: STAT 100" },
    ])

    expect(index.leadsTo.get("CS 138")).toEqual(["CS 241"])
    expect(index.leadsTo.get("CS 246")).toEqual(["CS 241"])
    expect(index.leadsTo.get("CS 246E")).toEqual(["CS 241"])
    expect(index.leadsTo.get("CS 136L")).toEqual(["CS 241"])
    expect(index.prereqs.get("CS 371")).toEqual(PREREQS["CS 371"])
    expect(index.leadsTo.has("STAT 100")).toBe(false)
  })
})
