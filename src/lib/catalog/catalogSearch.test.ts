import { describe, expect, it } from "vitest"
import { ALL_SUBJECTS, readCatalogSearch, shouldReadUrl, writeCatalogSearch } from "./catalogSearch"

const subjects = ["AFM", "CS", "MATH"]
const read = (query: string) => readCatalogSearch(new URLSearchParams(query), subjects)

describe("catalog search URL", () => {
  it("splits a leading subject code from the search text", () => {
    expect(read("q=math 137")).toEqual({ subject: "MATH", filter: "137" })
  })

  it("searches all subjects for plain text and keeps empty search on CS", () => {
    expect(read("q=algorithm")).toEqual({ subject: ALL_SUBJECTS, filter: "algorithm" })
    expect(read("q=linear+algebra")).toEqual({ subject: ALL_SUBJECTS, filter: "linear algebra" })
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

describe("shouldReadUrl", () => {
  const own = { fromCatalog: true }

  it("skips only the page's own writes", () => {
    expect(shouldReadUrl(false, "REPLACE", own)).toBe(false)
    expect(shouldReadUrl(false, "PUSH", null)).toBe(true)
  })

  it("reads on arrival and on Back or Forward, even to an entry the page wrote", () => {
    expect(shouldReadUrl(true, "REPLACE", own)).toBe(true)
    expect(shouldReadUrl(false, "POP", own)).toBe(true)
  })
})
