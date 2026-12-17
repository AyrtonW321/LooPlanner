import { isFailing } from "../data/completed"
import { ALL_TERM_IDS, type DegreePlan, type PlannedCourse } from "../data/degreePlan"
import {
  estimateCredit,
  isMathCourse,
  type ProgramRequirements,
  type ReqCourse,
  type ReqGroup,
} from "./requirements"

export type CourseAuditStatus = "passed" | "planned" | "unplanned"

export type AuditedCourse = {
  code: string
  name?: string
  credit?: number
  status: CourseAuditStatus
  /** Term label where the course is planned (e.g. "3A"), or null if passed/unplanned. */
  plannedTerm: string | null
}

export type AuditedAllGroup = {
  kind: "all"
  label: string
  complete: boolean
  /** True when not yet passed, but every remaining required course is in the plan. */
  allRemainingPlanned: boolean
  courses: AuditedCourse[]
  /** Required courses that have not been passed yet. */
  remaining: AuditedCourse[]
}

export type AuditedOneOfGroup = {
  kind: "oneOf"
  label: string
  complete: boolean
  /** First option planned in a non-failing term (null if already complete or none planned). */
  plannedOption: AuditedCourse | null
  options: AuditedCourse[]
}

export type AuditedChooseGroup = {
  kind: "choose"
  label: string
  complete: false
  needsReview: true
}

export type AuditedGroup = AuditedAllGroup | AuditedOneOfGroup | AuditedChooseGroup

export type DegreeAudit = {
  groups: AuditedGroup[]
  /** Unfinished "all" and "oneOf" groups (not yet satisfied by passed courses). */
  unfinishedCheckable: (AuditedAllGroup | AuditedOneOfGroup)[]
  /** Free-text "choose" groups that cannot be verified automatically. */
  reviewGroups: AuditedChooseGroup[]
  /** Number of unfinished checkable requirement groups. */
  requirementsLeft: number
  /** Number of unfinished checkable groups that still have unplanned requirements. */
  notPlannedCount: number
  mathUnits: number
  nonMathUnits: number
  totalUnits: number
}

/**
 * Map each non-failing planned course code to the term label where it is planned.
 * Failed attempts earn no credit and are skipped so a failed course never looks
 * planned unless a retake is scheduled.
 */
export function buildPlannedTermMap(
  plan: DegreePlan,
  onlineCourses?: Record<string, PlannedCourse[]>
): Map<string, string> {
  const map = new Map<string, string>()

  const orderedTerms = [
    ...ALL_TERM_IDS,
    ...Object.keys(plan).filter((t) => !ALL_TERM_IDS.includes(t)),
  ]
  for (const term of orderedTerms) {
    for (const course of plan[term] ?? []) {
      if (typeof course.grade === "number" && isFailing(course.grade)) continue
      if (!map.has(course.code)) map.set(course.code, term)
    }
  }

  if (onlineCourses) {
    for (const [slotId, list] of Object.entries(onlineCourses)) {
      for (const course of list) {
        if (typeof course.grade === "number" && isFailing(course.grade)) continue
        if (!map.has(course.code)) map.set(course.code, slotId)
      }
    }
  }

  return map
}

/**
 * All unique course codes that count toward unit estimates: passed courses plus
 * non-failed planned/online courses. Failed courses earn no credit.
 */
export function buildCreditCourseSet(
  passedCodes: ReadonlySet<string>,
  plan: DegreePlan,
  failedCodes: ReadonlySet<string>,
  onlineCourses?: Record<string, PlannedCourse[]>
): Set<string> {
  const set = new Set<string>(passedCodes)
  for (const list of Object.values(plan)) {
    for (const course of list) {
      if (typeof course.grade === "number" && isFailing(course.grade)) continue
      if (!failedCodes.has(course.code)) set.add(course.code)
    }
  }
  if (onlineCourses) {
    for (const list of Object.values(onlineCourses)) {
      for (const course of list) {
        if (typeof course.grade === "number" && isFailing(course.grade)) continue
        if (!failedCodes.has(course.code)) set.add(course.code)
      }
    }
  }
  return set
}

/** Sum estimated math, non-math, and total credit units across a set of courses. */
export function computeUnitProgress(codes: ReadonlySet<string>): {
  mathUnits: number
  nonMathUnits: number
  totalUnits: number
} {
  let mathUnits = 0
  let nonMathUnits = 0
  for (const code of codes) {
    const u = estimateCredit(code)
    if (isMathCourse(code)) mathUnits += u
    else nonMathUnits += u
  }
  return { mathUnits, nonMathUnits, totalUnits: mathUnits + nonMathUnits }
}

function auditCourse(
  course: ReqCourse,
  passedCodes: ReadonlySet<string>,
  plannedTerms: ReadonlyMap<string, string>
): AuditedCourse {
  if (passedCodes.has(course.code)) {
    return {
      code: course.code,
      name: course.name,
      credit: course.credit,
      status: "passed",
      plannedTerm: null,
    }
  }
  const plannedTerm = plannedTerms.get(course.code) ?? null
  return {
    code: course.code,
    name: course.name,
    credit: course.credit,
    status: plannedTerm ? "planned" : "unplanned",
    plannedTerm,
  }
}

/** Evaluate a single requirement group against passed courses and planned terms. */
export function auditGroup(
  group: ReqGroup,
  passedCodes: ReadonlySet<string>,
  plannedTerms: ReadonlyMap<string, string>
): AuditedGroup {
  if (group.kind === "choose") {
    return {
      kind: "choose",
      label: group.label,
      complete: false,
      needsReview: true,
    }
  }

  const audited = group.courses.map((c) => auditCourse(c, passedCodes, plannedTerms))

  if (group.kind === "all") {
    const remaining = audited.filter((c) => c.status !== "passed")
    const complete = remaining.length === 0
    return {
      kind: "all",
      label: group.label ?? "Complete all of the following",
      complete,
      allRemainingPlanned: !complete && remaining.every((c) => c.plannedTerm !== null),
      courses: audited,
      remaining,
    }
  }

  const complete = audited.some((c) => c.status === "passed")
  const plannedOption = complete ? null : audited.find((c) => c.plannedTerm !== null) ?? null
  return {
    kind: "oneOf",
    label: group.label ?? "Complete 1 of the following",
    complete,
    plannedOption,
    options: audited,
  }
}

/**
 * Audit a student's progress against their program requirements.
 *
 * Completion is strictly based on passed courses (`passedCodes`, which already
 * excludes failed attempts). Planned courses are tracked with their term so
 * the "What's left" summary can distinguish "planned in 3A" from "not planned yet".
 */
export function auditDegreeRequirements({
  requirements,
  passedCodes,
  failedCodes,
  plan,
  onlineCourses,
}: {
  requirements: ProgramRequirements
  passedCodes: ReadonlySet<string>
  failedCodes: ReadonlySet<string>
  plan: DegreePlan
  onlineCourses?: Record<string, PlannedCourse[]>
}): DegreeAudit {
  const plannedTerms = buildPlannedTermMap(plan, onlineCourses)
  const groups = requirements.groups.map((g) => auditGroup(g, passedCodes, plannedTerms))

  const unfinishedCheckable: (AuditedAllGroup | AuditedOneOfGroup)[] = []
  const reviewGroups: AuditedChooseGroup[] = []
  let notPlannedCount = 0

  for (const g of groups) {
    if (g.kind === "choose") {
      reviewGroups.push(g)
      continue
    }
    if (g.complete) continue
    unfinishedCheckable.push(g)
    const fullyPlanned = g.kind === "all" ? g.allRemainingPlanned : g.plannedOption !== null
    if (!fullyPlanned) notPlannedCount += 1
  }

  const creditSet = buildCreditCourseSet(passedCodes, plan, failedCodes, onlineCourses)
  const { mathUnits, nonMathUnits, totalUnits } = computeUnitProgress(creditSet)

  return {
    groups,
    unfinishedCheckable,
    reviewGroups,
    requirementsLeft: unfinishedCheckable.length,
    notPlannedCount,
    mathUnits,
    nonMathUnits,
    totalUnits,
  }
}

/** Short summary sentence for the top of "What's left". */
export function formatWhatsLeftSummary(requirementsLeft: number, notPlannedCount: number): string {
  if (requirementsLeft === 0) return "All tracked course requirements complete"
  const reqWord = requirementsLeft === 1 ? "requirement" : "requirements"
  if (notPlannedCount === 0) return `${requirementsLeft} ${reqWord} left, all planned`
  return `${requirementsLeft} ${reqWord} left, ${notPlannedCount} not planned yet`
}
