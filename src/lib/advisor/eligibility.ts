import {
  formatPrereqClause,
  statusForClauses,
  type PrereqClause,
  type PrereqStatus,
} from "../prereq/requirements"

export type AdvisorEligibilityResult = {
  code: string
  status: PrereqStatus | "unknown"
  prerequisites: string[]
  note?: string
}

/**
 * Evaluate prerequisite eligibility for the advisor tool.
 * When the catalog prerequisite index has not loaded (or failed) and there is no
 * hand-curated rule for `code`, returns `"unknown"` instead of falsely reporting `"met"`.
 */
export function evaluateAdvisorEligibility({
  code,
  indexReady,
  indexFailed,
  clauses,
  hasHandRule,
  passedCodes,
  bestGrades,
}: {
  code: string
  indexReady: boolean
  indexFailed: boolean
  clauses: PrereqClause[]
  hasHandRule: boolean
  passedCodes: Set<string>
  bestGrades: Map<string, number>
}): AdvisorEligibilityResult {
  if (!indexReady && !hasHandRule) {
    return {
      code,
      status: "unknown",
      prerequisites: [],
      note: indexFailed
        ? "Could not check prerequisites because the catalog prerequisite index failed to load."
        : "Could not check prerequisites because the catalog prerequisite index is still loading.",
    }
  }

  return {
    code,
    status: statusForClauses(clauses, passedCodes, bestGrades),
    prerequisites: clauses.map((clause) => formatPrereqClause(clause)),
  }
}
