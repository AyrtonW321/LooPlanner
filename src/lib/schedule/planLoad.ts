import { ALL_TERM_IDS, type DegreePlan } from "../data/degreePlan"
import type { FlowRating } from "../catalog/uwflow"
import type { PrereqClause } from "../prereq/requirements"

/** More than this many courses in a single study term triggers a heavy-term warning. */
export const MAX_RECOMMENDED_COURSES = 5

/** UW Flow "easy" rating strictly below this marks a course as hard. */
export const HARD_COURSE_EASY_THRESHOLD = 0.35

/** At least this many hard courses in one term triggers a stacked-hard warning. */
export const MIN_STACKED_HARD_COURSES = 2

export type LoadWarningKind = "heavy-term" | "hard-stack" | "same-term-prereq"

export type TermLoadWarning = {
  id: string
  kind: LoadWarningKind
  term: string
  title: string
  detail: string
}

/** True when a study term has more than MAX_RECOMMENDED_COURSES planned. */
export function isHeavyTerm(codes: readonly string[]): boolean {
  return codes.length > MAX_RECOMMENDED_COURSES
}

/**
 * Returns the courses in `codes` with a valid UW Flow "easy" rating below
 * HARD_COURSE_EASY_THRESHOLD, or an empty list if fewer than MIN_STACKED_HARD_COURSES.
 * Courses with missing/unfilled ratings are skipped (never guessed).
 */
export function findStackedHardCourses(
  codes: readonly string[],
  ratings?: ReadonlyMap<string, FlowRating | null>,
): string[] {
  if (!ratings) return []
  const hard: string[] = []
  for (const code of codes) {
    const rating = ratings.get(code)
    if (!rating || rating.filled <= 0 || rating.easy == null) continue
    if (rating.easy < HARD_COURSE_EASY_THRESHOLD) {
      hard.push(code)
    }
  }
  return hard.length >= MIN_STACKED_HARD_COURSES ? hard : []
}

/**
 * Finds courses whose unsatisfied prerequisite is planned in the same term rather
 * than an earlier one. Skips any clause already satisfied before the term.
 */
export function findSameTermPrereqs(
  codes: readonly string[],
  haveBefore: ReadonlySet<string>,
  resolve: (code: string) => PrereqClause[],
): { course: string; prereq: string }[] {
  const termSet = new Set(codes)
  const out: { course: string; prereq: string }[] = []
  const seen = new Set<string>()

  for (const course of codes) {
    for (const clause of resolve(course)) {
      const satisfiedBefore = clause.some((route) =>
        route.every((req) => haveBefore.has(req.code)),
      )
      if (satisfiedBefore) continue

      for (const route of clause) {
        for (const req of route) {
          if (req.code === course) continue
          if (!termSet.has(req.code) || haveBefore.has(req.code)) continue
          const pairKey = `${course}->${req.code}`
          if (seen.has(pairKey)) continue
          seen.add(pairKey)
          out.push({ course, prereq: req.code })
        }
      }
    }
  }

  return out
}

/**
 * Cumulative set of passed/planned course codes taken strictly before each study term.
 * Matches PlannerTerms' `haveBeforeSlot` semantics (failed courses earn no credit).
 */
export function computeHaveBeforeTerm(
  plan: DegreePlan,
  passedCodes: ReadonlySet<string>,
  failedCodes: ReadonlySet<string>,
  termOrder: readonly string[] = ALL_TERM_IDS,
): Record<string, Set<string>> {
  const map: Record<string, Set<string>> = {}
  const acc = new Set<string>(passedCodes)
  for (const term of termOrder) {
    map[term] = new Set(acc)
    for (const course of plan[term] ?? []) {
      if (!failedCodes.has(course.code)) acc.add(course.code)
    }
  }
  return map
}

/** Compute all load/risk warnings for one non-completed study term. */
export function computeTermLoadWarnings({
  term,
  codes,
  haveBefore,
  resolve,
  ratings,
}: {
  term: string
  codes: readonly string[]
  haveBefore: ReadonlySet<string>
  resolve: (code: string) => PrereqClause[]
  ratings?: ReadonlyMap<string, FlowRating | null>
}): TermLoadWarning[] {
  const warnings: TermLoadWarning[] = []

  if (isHeavyTerm(codes)) {
    warnings.push({
      id: `heavy-${term}`,
      kind: "heavy-term",
      term,
      title: `Heavy term (${term})`,
      detail: `${codes.length} courses planned in ${term} (more than ${MAX_RECOMMENDED_COURSES})`,
    })
  }

  const hard = findStackedHardCourses(codes, ratings)
  if (hard.length >= MIN_STACKED_HARD_COURSES) {
    warnings.push({
      id: `hard-${term}`,
      kind: "hard-stack",
      term,
      title: `Tough course stack (${term})`,
      detail: `${hard.join(", ")} all have low UW Flow easy ratings`,
    })
  }

  for (const pair of findSameTermPrereqs(codes, haveBefore, resolve)) {
    warnings.push({
      id: `stp-${term}-${pair.course}-${pair.prereq}`,
      kind: "same-term-prereq",
      term,
      title: `Prerequisite in same term (${term})`,
      detail: `${pair.course} requires ${pair.prereq} before ${term}`,
    })
  }

  return warnings
}
