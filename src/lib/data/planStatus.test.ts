import { describe, expect, it } from "vitest"
import { planStatus } from "./planStatus"

const plan = { "2A": [{ code: "CS 246", name: "OOP" }] }
const none = new Set<string>()

describe("planStatus", () => {
  it("shows the term a planned course is in", () => {
    expect(planStatus("CS 246", plan, none, "1B")).toEqual({ state: "planned", term: "2A" })
  })

  it("marks a completed course that is not in the plan", () => {
    expect(planStatus("CS 135", plan, new Set(["CS 135"]), "1B")).toEqual({ state: "completed", term: "1B" })
  })

  it("starts on the current term, or 1A without one", () => {
    expect(planStatus("CS 341", plan, none, "3A")).toEqual({ state: "free", term: "3A" })
    expect(planStatus("CS 341", plan, none, undefined)).toEqual({ state: "free", term: "1A" })
    expect(planStatus("CS 341", plan, none, "nonsense")).toEqual({ state: "free", term: "1A" })
  })
})
