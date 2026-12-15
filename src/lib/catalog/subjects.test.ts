import { describe, expect, it } from "vitest"
import { uniqueSubjects } from "./subjects"

describe("uniqueSubjects", () => {
  it("keeps one entry per code, sorted", () => {
    const list = [
      { code: "MATH", name: "Mathematics" },
      { code: "COMMST", name: "Communication Studies" },
      { code: "COMMST", name: "Communication Studies" },
      { code: "DEI", name: "DEI" },
      { code: "DEI", name: "Diversity" },
    ]
    expect(uniqueSubjects(list)).toEqual([
      { code: "COMMST", name: "Communication Studies" },
      { code: "DEI", name: "DEI" },
      { code: "MATH", name: "Mathematics" },
    ])
  })
})
