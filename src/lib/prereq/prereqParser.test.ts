import { describe, expect, it } from "vitest"
import { parsePrereqClauses } from "./prereqParser"

const codes = (clauses: ReturnType<typeof parsePrereqClauses>) =>
  clauses.map((clause) =>
    clause
      .map((entry) => {
        const route = Array.isArray(entry) ? entry : [entry]
        return route
          .map((course) => course.code.replace(/\s+/g, "") + (course.minGrade ? `≥${course.minGrade}` : ""))
          .join("+")
      })
      .join(" | ")
  )

const fixtures = [
  {
    course: "CS 246",
    text: "Prereq: (CS 146 and CS 136L) or (a grade of 60% or higher in CS 138) or (CS 136L and a grade of 60% or higher in CS 136); Honours Mathematics students only. Antireq: CS 246E, CS  247, MSE 342, SYDE 322",
    expected: ["CS146+CS136L | CS138≥60 | CS136L+CS136≥60"],
  },
  {
    course: "CS 241",
    text: "Prereq: CS 138 or (CS 246/246E and CS 136L) or (CS 136L and a grade of 85% or higher in one of CS 136 or 146); Honours Computer Science, Honours Data Science (BCS, BMath), BCFM, BSE students only. Antireq: CS 230, CS 241E, ECE 351",
    expected: ["CS138 | CS246+CS136L | CS246E+CS136L | CS136L+CS136≥85 | CS136L+CS146≥85"],
  },
  {
    course: "CS 240",
    text: "Prereq: (CS 245/245E or SE 212), (one of CS 241/241E, 246/246E, 247), (one of STAT 206, 230, 240); Honours Computer Science, Honours Data Science (BCS, BMath), BCFM, BSE students only. Antireq: BME 122, CS 234, CS 240E, ECE 250, MTE 140, SYDE 223",
    expected: ["CS245 | CS245E | SE212", "CS241 | CS241E | CS246 | CS246E | CS247", "STAT206 | STAT230 | STAT240"],
  },
  {
    course: "CS 350",
    text: "Prereq: CS 240/240E, 241/241E, 246/246E, (CS 251/251E or ECE 222); Honours Computer Science, Honours Data Science (BCS), BCFM, BSE students only. Antireq: ECE 254, 350, MTE 241, SE 350",
    expected: ["CS240 | CS240E", "CS241 | CS241E", "CS246 | CS246E", "CS251 | CS251E | ECE222"],
  },
  {
    course: "CS 136",
    text: "Prereq: One of CS 145, at least 90% in CS 115, at least 70% in CS 116, at least 60% in CS 135. Coreq: CS 136L. Antireq: CS 137, 138, 146, PHYS 239",
    expected: ["CS145 | CS115≥90 | CS116≥70 | CS135≥60"],
  },
  {
    course: "MATH 239",
    text: "Prereq: ((MATH 106 with a grade of at least 70% or MATH 136 or MATH 146) and (MATH 135 with a grade of at least 60% or MATH 145)) or level at least 2A Software Engineering; Honours Mathematics or BCFM students only. Antireq: MATH 229, MATH 249",
    expected: ["MATH106≥70 | MATH136 | MATH146", "MATH135≥60 | MATH145"],
  },
  {
    course: "AMATH 242",
    text: "Prereq: One of CS 116, CS 136, CS 138, CS 146; One of (CS 114 with a minimum grade of 60%), CS 115, 135, 145; MATH 235 or MATH 245; MATH 237 or MATH 247",
    expected: ["CS116 | CS136 | CS138 | CS146", "CS114≥60 | CS115 | CS135 | CS145", "MATH235 | MATH245", "MATH237 | MATH247"],
  },
  {
    course: "ECE 250",
    text: "Prereq: Level at least 2A Computer Engineering or Electrical Engineering. Antireq: CS 234, CS 240, CS 240E, CS 341",
    expected: [],
  },
]

describe("parsePrereqClauses", () => {
  it.each(fixtures)("parses the $course requirement routes", ({ text, expected }) => {
    expect(codes(parsePrereqClauses(text))).toEqual(expected)
  })

  it("shares a grade across the course group it marks", () => {
    const r = parsePrereqClauses(
      "Prereq: (MATH 106 or 114 or 115 with a grade of at least 70%) or (MATH 136 with a grade of at least 60%) or MATH 146; Honours Mathematics students."
    )
    expect(codes(r)).toEqual([
      "MATH106≥70 | MATH114≥70 | MATH115≥70 | MATH136≥60 | MATH146",
    ])
  })

  it("splits clauses and keeps grades attached only to marked courses", () => {
    const r = parsePrereqClauses(
      "Prereq: (One of MATH 106, 114, 115, 136, 146) and (MATH 128 with at least 70% or MATH 138 with at least 60% or MATH 148); Honours Math students."
    )
    expect(codes(r)).toEqual([
      "MATH106 | MATH114 | MATH115 | MATH136 | MATH146",
      "MATH128≥70 | MATH138≥60 | MATH148",
    ])
  })

  it("reads shorthand without dropping the rest of the text", () => {
    expect(codes(parsePrereqClauses("Prereq: PHIL/PSYCH 256"))).toEqual(["PHIL256 | PSYCH256"])
    expect(
      codes(
        parsePrereqClauses(
          "Prereq:(One of MATH106, 136, 146), 237 or 247, STAT 230or240 &(one of AFM 272/ACTSC291,ACTSC371,372,ECON371,BUS393W);Lev at least 3A;Not open to GenMath stdts. Antireq:AMATH250,251"
        )
      )
    ).toEqual([
      "MATH106 | MATH136 | MATH146",
      "MATH237 | MATH247",
      "STAT230 | STAT240",
      "AFM272 | ACTSC291 | ACTSC371 | ACTSC372 | ECON371 | BUS393W",
    ])
    expect(
      codes(parsePrereqClauses("Prereq: One of PHYS 111 (minimum grade 80%), AMATH 271, ECE 105, PHYS 115. Coreq: One of MATH 116"))
    ).toEqual(["PHYS111≥80 | AMATH271 | ECE105 | PHYS115"])
  })

  it("keeps a bracketed ';' inside its own 'One of' list", () => {
    expect(
      codes(
        parsePrereqClauses(
          "Prereq: One of CS 116, 136, 138, 146 or (CS 114 with at least 60%; CS 115 or CS 135). Not open to Honours. Antireq: CS 240"
        )
      )
    ).toEqual(["CS116 | CS136 | CS138 | CS146 | CS114≥60+CS115 | CS114≥60+CS135"])
  })

  it("never invents a course from prose or a level", () => {
    expect(codes(parsePrereqClauses("Prereq: Any 300-level course in the faculty"))).toEqual([])
    expect(codes(parsePrereqClauses("Prereq: MATH 135 and any 300-level course"))).toEqual(["MATH135"])
    expect(
      codes(parsePrereqClauses("Prereq: FINE/VCULT 209; At least 2.0 units of FINE 200-level studio courses; Level at least 3A"))
    ).toEqual(["FINE209 | VCULT209"])
  })

  it("excludes corequisite and antirequisite courses", () => {
    const r = parsePrereqClauses(
      "Prereq: MATH 135 or 145. Coreq: MATH 136L. Antireq: MATH 225, 245"
    )
    expect(codes(r)).toEqual(["MATH135 | MATH145"])
  })

  it("returns nothing when there is no requirements text", () => {
    expect(parsePrereqClauses(undefined)).toEqual([])
    expect(parsePrereqClauses("")).toEqual([])
  })

  it("does not scan course codes out of prose when there is no Prereq: label", () => {
    const r = parsePrereqClauses(
      "Continuation of CS 246. Antireq: CS 247. Students may not receive credit for both."
    )
    expect(codes(r)).toEqual([])
  })
})
