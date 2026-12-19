import type { Meeting, Section } from "../catalog/courses"
import type { TimetableEntry } from "./timetable"

/** Maximum sections examined per (course, component) slot during suggestion search. */
export const MAX_SECTIONS_PER_SLOT = 12

/** Maximum backtracking search nodes visited before stopping to avoid freezing the tab. */
export const DEFAULT_SEARCH_BUDGET = 200_000

/** Two meetings clash if they're on the same day and their times overlap. */
export function meetingsOverlap(a: Meeting, b: Meeting): boolean {
  return a.day === b.day && a.start < b.end && b.start < a.end
}

function meetingSetsOverlap(a: Meeting[], b: Meeting[]): boolean {
  for (const ma of a) for (const mb of b) if (meetingsOverlap(ma, mb)) return true
  return false
}

export function entriesConflict(a: TimetableEntry, b: TimetableEntry): boolean {
  return meetingSetsOverlap(a.meetings, b.meetings)
}

export type ConflictResult = {
  /** Section ids involved in at least one conflict. */
  sectionIds: Set<string>
  /** Human-readable conflicting pairs. */
  pairs: { a: TimetableEntry; b: TimetableEntry }[]
}

export function findConflicts(entries: TimetableEntry[]): ConflictResult {
  const sectionIds = new Set<string>()
  const pairs: { a: TimetableEntry; b: TimetableEntry }[] = []
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      if (entriesConflict(entries[i], entries[j])) {
        sectionIds.add(entries[i].sectionId)
        sectionIds.add(entries[j].sectionId)
        pairs.push({ a: entries[i], b: entries[j] })
      }
    }
  }
  return { sectionIds, pairs }
}

// --- Auto-suggest conflict-free combinations ---

export type CourseOptions = { code: string; title: string; sections: Section[] }
export type ChosenSection = { code: string; title: string; section: Section }

export type TruncatedSlot = {
  code: string
  type: string
  total: number
  checked: number
}

export type ComboSearchResult = {
  combos: ChosenSection[][]
  /** True when the search hit the step budget before exhausting all branches. */
  exhausted: boolean
  /** Components whose section list exceeded MAX_SECTIONS_PER_SLOT and was trimmed. */
  truncatedSlots: TruncatedSlot[]
}

function sectionsConflict(a: Section, b: Section): boolean {
  return meetingSetsOverlap(a.meetings, b.meetings)
}

/**
 * Backtracking search for conflict-free schedules. Each course contributes one
 * "slot" per component type (LEC, TUT, LAB…); slots with the fewest options are
 * explored first to prune dead branches early. Stops after `stepBudget` steps
 * so impossible schedules cannot freeze the browser tab.
 */
export function conflictFreeCombos(
  courses: CourseOptions[],
  max = 5,
  stepBudget = DEFAULT_SEARCH_BUDGET,
): ComboSearchResult {
  const slots: ChosenSection[][] = []
  const truncatedSlots: TruncatedSlot[] = []

  for (const c of courses) {
    const byType = new Map<string, Section[]>()
    for (const s of c.sections) {
      // Async/online sections have no scheduled meetings so they never overlap.
      const arr = byType.get(s.type) ?? []
      arr.push(s)
      byType.set(s.type, arr)
    }
    for (const [type, list] of byType) {
      if (list.length > MAX_SECTIONS_PER_SLOT) {
        truncatedSlots.push({
          code: c.code,
          type,
          total: list.length,
          checked: MAX_SECTIONS_PER_SLOT,
        })
      }
      slots.push(
        list
          .slice(0, MAX_SECTIONS_PER_SLOT)
          .map((section) => ({ code: c.code, title: c.title, section })),
      )
    }
  }

  // Order slots with the fewest options first (fail-first heuristic).
  slots.sort((a, b) => a.length - b.length)

  const combos: ChosenSection[][] = []
  const chosen: ChosenSection[] = []
  let steps = 0
  let exhausted = false

  const backtrack = (i: number) => {
    if (combos.length >= max || exhausted) return
    if (i === slots.length) {
      combos.push([...chosen])
      return
    }
    for (const option of slots[i]) {
      steps += 1
      if (steps > stepBudget) {
        exhausted = true
        return
      }
      const clashes = chosen.some((c) => sectionsConflict(c.section, option.section))
      if (clashes) continue
      chosen.push(option)
      backtrack(i + 1)
      chosen.pop()
      if (combos.length >= max || exhausted) return
    }
  }

  if (slots.length > 0) backtrack(0)
  return { combos, exhausted, truncatedSlots }
}
