import { describe, expect, it } from "vitest"
import type { Course } from "./courses"
import type { FlowRating } from "./uwflow"
import { sortCourses, type CourseSortKey } from "./courseSort"

const course = (code: string, name = code): Course => ({
  code,
  name,
  subject: code.split(" ")[0],
  description: "",
  prereqs: [],
  sections: [],
})

const rating = (liked: number | null, useful: number | null, easy: number | null, filled: number): FlowRating => ({
  liked, useful, easy, filled, comments: 0,
})

describe("sortCourses", () => {
  const courses = [course("CS 2XX", "Placeholder"), course("CS 136", "Zebra"), course("CS 135", "Alpha"), course("CS 145", "No ratings")]
  const ratings = new Map<string, FlowRating | null>([
    ["CS 136", rating(0.8, 0.2, 0.6, 4)],
    ["CS 135", rating(0.4, 0.9, 0.3, 8)],
    ["CS 145", null],
  ])

  it.each([
    ["code", "asc", ["CS 135", "CS 136", "CS 145", "CS 2XX"]],
    ["name", "asc", ["CS 135", "CS 145", "CS 136", "CS 2XX"]],
    ["liked", "desc", ["CS 136", "CS 135", "CS 145", "CS 2XX"]],
    ["useful", "desc", ["CS 135", "CS 136", "CS 145", "CS 2XX"]],
    ["easy", "desc", ["CS 136", "CS 135", "CS 145", "CS 2XX"]],
    ["ratings", "desc", ["CS 135", "CS 136", "CS 145", "CS 2XX"]],
  ] as [CourseSortKey, "asc" | "desc", string[]][]) (
    "%s %s keeps missing ratings and XX last",
    (key, direction, expected) => {
      expect(sortCourses(courses, ratings, key, direction).map((item) => item.code)).toEqual(expected)
    },
  )
})

describe("placeholder codes", () => {
  const order = (...codes: string[]) =>
    sortCourses(codes.map((code) => course(code)), new Map(), "code", "asc").map((item) => item.code)

  it("sends single-X transfer codes to the end too", () => {
    expect(order("CS 23X", "ARTS 1X000", "CS 240")).toEqual(["CS 240", "ARTS 1X000", "CS 23X"])
  })

  it("keeps real courses with an X suffix in number order", () => {
    expect(order("ENGL 210", "ENGL 108X")).toEqual(["ENGL 108X", "ENGL 210"])
    expect(order("BUS 462", "BUS 461X", "BUS 461")).toEqual(["BUS 461", "BUS 461X", "BUS 462"])
  })
})
