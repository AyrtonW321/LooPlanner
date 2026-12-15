import { useMemo } from "react"
import { ALL_TERM_IDS, completedTerms, useDegreePlan, type DegreePlan } from "./data/degreePlan"
import { useCompleted, type CompletedCourse } from "./data/completed"
import { deriveRecord } from "./prereq/record"
import { useProfileMeta } from "./data/profile"
import { usePrereqIndex } from "./prereq/usePrereq"
import type { PrereqClause } from "./prereq/requirements"

export type AlertKind = "missing-grade" | "failed" | "prereq-grade"

export type Alert = {
  id: string
  kind: AlertKind
  title: string
  detail: string
  to: string
}

type Params = {
  plan: DegreePlan
  completed: CompletedCourse[]
  currentTerm: string
  resolve: (code: string) => PrereqClause[]
}

/**
 * Everything the student needs to account for, derived from their plan, grades,
 * and current term. Grades are only expected for terms already completed.
 */
export function computeAlerts({ plan, completed, currentTerm, resolve }: Params): Alert[] {
  const alerts: Alert[] = []
  if (!currentTerm) return alerts // can't reason about completion without a current term

  const { passedCodes, failedCodes, bestGrades } = deriveRecord(plan, completed)
  const curIdx = ALL_TERM_IDS.indexOf(currentTerm)
  const done = completedTerms(currentTerm)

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
      const met = clause.some((route) =>
        route.every((course) => {
          if (!passedCodes.has(course.code)) return false
          if (!course.minGrade) return true
          const grade = bestGrades.get(course.code)
          return grade !== undefined && grade >= course.minGrade
        })
      )
      if (met) continue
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
  const { resolve } = usePrereqIndex()

  return useMemo(
    () => computeAlerts({ plan, completed, currentTerm: meta?.currentTerm ?? "", resolve }),
    [plan, completed, meta?.currentTerm, resolve]
  )
}
