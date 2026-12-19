import { ALL_TERM_IDS, type DegreePlan } from "../data/degreePlan"

/** Non-course uppercase words that can precede a 3-digit number in prose. */
const NON_SUBJECT_WORDS = new Set([
  "YEAR",
  "TERM",
  "FALL",
  "WINTER",
  "SPRING",
  "UNIT",
  "UNITS",
  "LEVEL",
  "GRADE",
  "STEP",
  "HTTP",
  "HTTPS",
  "ERROR",
  "CODE",
  "ROOM",
  "PAGE",
  "OVER",
  "AT",
  "IN",
  "ON",
  "TO",
  "OF",
  "OR",
  "AND",
  "FOR",
  "THE",
  "TOP",
  "MIN",
  "MAX",
])

const COURSE_CODE_RE = /\b([A-Z]{2,6})\s+(\d{3}[A-Z]?)\b/g
const MAX_EXTRACTED_COURSES = 8

/**
 * Extract unique normalized UW course codes (e.g. "AMATH 449", "CS 246E")
 * mentioned in an advisor reply, preserving first-appearance order.
 */
export function extractCourseCodes(text: string): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  COURSE_CODE_RE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = COURSE_CODE_RE.exec(text)) !== null) {
    const subject = match[1]
    const num = match[2]
    if (NON_SUBJECT_WORDS.has(subject)) continue
    const code = `${subject} ${num}`
    if (seen.has(code)) continue
    seen.add(code)
    result.push(code)
    if (result.length >= MAX_EXTRACTED_COURSES) break
  }
  return result
}

/**
 * Default target study term for 1-click "Add to planner" chips:
 * the next unlocked academic term after `currentTerm`, falling back to
 * `currentTerm` (if unlocked) or the first unlocked term.
 */
export function defaultNextStudyTerm(
  currentTerm?: string | null,
  lockedTerms?: ReadonlySet<string>,
): string {
  const isUnlocked = (id: string) => !lockedTerms?.has(id)
  const idx = currentTerm ? ALL_TERM_IDS.indexOf(currentTerm) : -1

  if (idx >= 0) {
    for (let i = idx + 1; i < ALL_TERM_IDS.length; i++) {
      if (isUnlocked(ALL_TERM_IDS[i])) return ALL_TERM_IDS[i]
    }
    if (isUnlocked(ALL_TERM_IDS[idx])) return ALL_TERM_IDS[idx]
  }

  return ALL_TERM_IDS.find(isUnlocked) ?? ALL_TERM_IDS[0]
}

/** Find the first term in `plan` containing `code`, or null if not planned. */
export function findPlannedTerm(plan: DegreePlan, code: string): string | null {
  const target = code.trim().toUpperCase()
  for (const termId of ALL_TERM_IDS) {
    const list = plan[termId] ?? []
    if (list.some((c) => c.code.trim().toUpperCase() === target)) return termId
  }
  for (const [termId, list] of Object.entries(plan)) {
    if (list.some((c) => c.code.trim().toUpperCase() === target)) return termId
  }
  return null
}
