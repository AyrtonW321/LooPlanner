import { PREREQS, type PrereqClause } from "./requirements"
import { parsePrereqClauses } from "./prereqParser"

export type CatalogRequirement = {
  code: string
  requirements?: string | null
}

export type PrereqIndex = {
  prereqs: Map<string, PrereqClause[]>
  leadsTo: Map<string, string[]>
}

/** Build prerequisite lookup and reverse edges from a catalog snapshot. */
export function buildPrereqIndex(courses: readonly CatalogRequirement[]): PrereqIndex {
  const prereqs = new Map<string, PrereqClause[]>()
  for (const course of courses) {
    const parsed = parsePrereqClauses(course.requirements)
    if (parsed.length) prereqs.set(course.code, parsed)
  }
  // Hand entries are a fallback for courses the catalog gives no usable rule for.
  for (const [code, clauses] of Object.entries(PREREQS)) if (!prereqs.has(code)) prereqs.set(code, clauses)

  const leadsTo = new Map<string, string[]>()
  for (const [target, clauses] of prereqs) {
    const seen = new Set<string>()
    for (const clause of clauses) {
      for (const route of clause) {
        for (const course of route) {
          if (seen.has(course.code)) continue
          seen.add(course.code)
          const targets = leadsTo.get(course.code) ?? []
          if (!targets.includes(target)) targets.push(target)
          leadsTo.set(course.code, targets)
        }
      }
    }
  }

  return { prereqs, leadsTo }
}
