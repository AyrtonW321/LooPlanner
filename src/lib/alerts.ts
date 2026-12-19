import { useMemo } from "react"
import { ALL_TERM_IDS, completedTerms, useDegreePlan, type DegreePlan } from "./data/degreePlan"
import { useCompleted, type CompletedCourse } from "./data/completed"
import { deriveRecord } from "./prereq/record"
import { useProfileMeta } from "./data/profile"
import { usePrereqIndex } from "./prereq/usePrereq"
import { statusForClauses, type PrereqClause } from "./prereq/requirements"
import { useCourseRatings, type FlowRating } from "./catalog/uwflow"
import {
  computeTermSeasonWarnings,
  deriveTermSeasons,
  useOfferedSeasons,
  type OfferedSeasonsMap,
  type Season,
} from "./catalog/offered"
import { useCoopPlan } from "./data/coop"
import { computeHaveBeforeTerm, computeTermLoadWarnings, type LoadWarningKind } from "./schedule/planLoad"

export type AlertKind =
  | "missing-grade"
  | "failed"
  | "prereq-grade"
  | LoadWarningKind
  | "season-mismatch"

export type Alert = {
  id: string
  kind: AlertKind
  title: string
  detail: string
  to: string
  term?: string
}

type Params = {
  plan: DegreePlan
  completed: CompletedCourse[]
  currentTerm: string
  resolve: (code: string) => PrereqClause[]
  ratings?: ReadonlyMap<string, FlowRating | null>
  termSeasons?: Record<string, Season>
  offered?: OfferedSeasonsMap
}

/**
 * Everything the student needs to account for, derived from their plan, grades,
 * and current term. Grades are only expected for terms already completed; load
 * and season warnings apply only to terms not yet completed.
 */
export function computeAlerts({
  plan,
  completed,
  currentTerm,
  resolve,
  ratings,
  termSeasons,
  offered,
}: Params): Alert[] {
  const alerts: Alert[] = []
  if (!currentTerm) return alerts // can't reason about completion without a current term

  const { passedCodes, failedCodes, bestGrades } = deriveRecord(plan, completed)
  const curIdx = ALL_TERM_IDS.indexOf(currentTerm)
  const done = completedTerms(currentTerm)
  const doneSet = new Set(done)

  // (a) Missing grades: a course in an already-completed term with no grade.
  for (const t of done) {
    for (const c of plan[t] ?? []) {
      if (c.grade === undefined) {
        alerts.push({
          id: `mg-${t}-${c.code}`,
          kind: "missing-grade",
          title: "Missing grade",
          detail: `Enter your grade for ${c.code} (${t})`,
          to: "/app/planner/completed",
        })
      }
    }
  }

  // (b) Courses failed everywhere with no retake planned in current/future terms.
  for (const code of failedCodes) {
    const retakePlanned = Object.entries(plan).some(
      ([t, list]) =>
        list.some((x) => x.code === code) && curIdx >= 0 && ALL_TERM_IDS.indexOf(t) >= curIdx
    )
    if (!retakePlanned) {
      alerts.push({
        id: `fail-${code}`,
        kind: "failed",
        title: `Failed ${code}`,
        detail: `${code} earns no credit — plan a retake`,
        to: "/app/planner",
      })
    }
  }

  // (c) Prerequisite grade shortfalls. A low mark matters only if no route
  // through the clause is already satisfied.
  const plannedCodes = new Set(Object.values(plan).flat().map((c) => c.code))
  for (const code of plannedCodes) {
    for (const clause of resolve(code)) {
      // "grade" (a route waits on an unrecorded mark) is not a shortfall either.
      if (statusForClauses([clause], passedCodes, bestGrades) !== "missing") continue
      for (const route of clause) {
        for (const course of route) {
          if (!course.minGrade) continue
          const grade = bestGrades.get(course.code)
          if (grade !== undefined && grade < course.minGrade) {
            alerts.push({
              id: `pg-${code}-${course.code}`,
              kind: "prereq-grade",
              title: "Prerequisite grade too low",
              detail: `${code} needs ${course.code} ≥ ${course.minGrade}% — you have ${grade}%`,
              to: `/app/courses/${encodeURIComponent(code)}`,
            })
          }
        }
      }
    }
  }

  // (d) Term load warnings (heavy term, stacked hard courses, same-term prereqs)
  // for terms that are not already completed.
  const haveBeforeByTerm = computeHaveBeforeTerm(plan, passedCodes, failedCodes)
  for (const term of ALL_TERM_IDS) {
    if (doneSet.has(term)) continue
    const list = plan[term] ?? []
    if (list.length === 0) continue
    const loadWarnings = computeTermLoadWarnings({
      term,
      codes: list.map((c) => c.code),
      haveBefore: haveBeforeByTerm[term] ?? passedCodes,
      resolve,
      ratings,
    })
    for (const w of loadWarnings) {
      alerts.push({
        id: w.id,
        kind: w.kind,
        title: w.title,
        detail: w.detail,
        to: "/app/planner",
        term: w.term,
      })
    }

    if (termSeasons && offered) {
      const seasonWarnings = computeTermSeasonWarnings({
        term,
        codes: list.map((c) => c.code),
        termSeason: termSeasons[term],
        offered,
      })
      for (const w of seasonWarnings) {
        alerts.push({
          id: w.id,
          kind: w.kind,
          title: w.title,
          detail: w.detail,
          to: "/app/planner",
          term: w.term,
        })
      }
    }
  }

  // De-dupe by id.
  const seen = new Set<string>()
  return alerts.filter((a) => (seen.has(a.id) ? false : (seen.add(a.id), true)))
}

export function badgeLabel(count: number): string {
  return count <= 0 ? "" : count > 9 ? "9+" : String(count)
}

export function useAlerts(): Alert[] {
  const { plan } = useDegreePlan()
  const { completed } = useCompleted()
  const { meta } = useProfileMeta()
  const { slots } = useCoopPlan()
  const { resolve } = usePrereqIndex()
  const offered = useOfferedSeasons()

  const activeCodes = useMemo(() => {
    const done = new Set(completedTerms(meta?.currentTerm))
    const codes: string[] = []
    for (const [term, list] of Object.entries(plan)) {
      if (done.has(term)) continue
      for (const c of list) codes.push(c.code)
    }
    return codes
  }, [plan, meta?.currentTerm])

  const { ratings } = useCourseRatings(activeCodes)
  const termSeasons = useMemo(
    () => deriveTermSeasons(slots, meta?.gradTerm),
    [slots, meta?.gradTerm]
  )

  return useMemo(
    () =>
      computeAlerts({
        plan,
        completed,
        currentTerm: meta?.currentTerm ?? "",
        resolve,
        ratings,
        termSeasons,
        offered,
      }),
    [plan, completed, meta?.currentTerm, resolve, ratings, termSeasons, offered]
  )
}
