import { describe, expect, it } from "vitest"
import { ALL_SUBJECTS, readCatalogSearch, writeCatalogSearch } from "./catalogSearch"

const subjects = ["AFM", "CS", "MATH"]
const read = (query: string) => readCatalogSearch(new URLSearchParams(query), subjects)

describe("catalog search URL", () => {
  it("splits a leading subject code from the search text", () => {
    expect(read("q=math 137")).toEqual({ subject: "MATH", filter: "137" })
  })

  it("falls back to CS for plain text or no query", () => {
    expect(read("q=algorithm")).toEqual({ subject: "CS", filter: "algorithm" })
    expect(read("")).toEqual({ subject: "CS", filter: "" })
  })

  it.each([
    [ALL_SUBJECTS, "algorithm"],
    [ALL_SUBJECTS, ""],
    ["MATH", "137"],
    ["CS", ""],
  ])("survives a reload: %s %s", (subject, filter) => {
    const params = new URLSearchParams(writeCatalogSearch(subject, filter))
    expect(readCatalogSearch(params, subjects)).toEqual({ subject, filter })
  })
})
