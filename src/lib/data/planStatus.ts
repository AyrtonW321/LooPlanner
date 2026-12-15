import { ALL_TERM_IDS, type DegreePlan } from "./degreePlan"

export type PlanStatus = {
  state: "planned" | "completed" | "free"
  /** Term the "Add to your plan" box starts on. */
  term: string
}

/** Where a course stands for the course page: planned (and when), completed, or neither. */
export function planStatus(
  code: string,
  plan: DegreePlan,
  completedCodes: ReadonlySet<string>,
  currentTerm: string | undefined
): PlanStatus {
  const plannedIn = ALL_TERM_IDS.find((term) => plan[term]?.some((entry) => entry.code === code))
  if (plannedIn) return { state: "planned", term: plannedIn }
  const fallback = currentTerm && ALL_TERM_IDS.includes(currentTerm) ? currentTerm : "1A"
  return { state: completedCodes.has(code) ? "completed" : "free", term: fallback }
}
