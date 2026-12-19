import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Check, Plus } from "lucide-react"
import {
  defaultNextStudyTerm,
  extractCourseCodes,
  findPlannedTerm,
} from "../../lib/advisor/recommendations"
import { getTermInfo, listAllCourses } from "../../lib/catalog/catalog"
import { ALL_TERM_IDS, useDegreePlan } from "../../lib/data/degreePlan"
import { useProfileMeta } from "../../lib/data/profile"
import { useAcademicRecord } from "../../lib/prereq/record"

let courseNameMapPromise: Promise<Map<string, string>> | null = null

function loadCourseNames(): Promise<Map<string, string>> {
  if (!courseNameMapPromise) {
    courseNameMapPromise = getTermInfo()
      .then((t) => listAllCourses(t.termCode))
      .then((courses) => new Map(courses.map((c) => [c.code.toUpperCase(), c.name])))
      .catch(() => new Map<string, string>())
  }
  return courseNameMapPromise
}

/** Actionable course chips rendered under an advisor reply for 1-click planner additions. */
export default function RecommendedCourses({ text }: { text: string }) {
  const codes = useMemo(() => extractCourseCodes(text), [text])
  const { plan, lockedTerms, addCourse } = useDegreePlan()
  const { meta } = useProfileMeta()
  const { passedCodes } = useAcademicRecord()
  const [names, setNames] = useState<Map<string, string> | null>(null)

  const defaultTerm = useMemo(
    () => defaultNextStudyTerm(meta?.currentTerm, lockedTerms),
    [meta?.currentTerm, lockedTerms],
  )
  const [termChoices, setTermChoices] = useState<Record<string, string>>({})

  useEffect(() => {
    if (codes.length === 0) return
    let alive = true
    void loadCourseNames().then((map) => {
      if (alive) setNames(map)
    })
    return () => {
      alive = false
    }
  }, [codes.length])

  if (codes.length === 0) return null

  return (
    <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Recommended courses">
      {codes.map((code) => {
        const name = names?.get(code) ?? ""
        const passed = passedCodes.has(code)
        const plannedTerm = findPlannedTerm(plan, code)
        const selectedTerm = termChoices[code] ?? defaultTerm
        const isLocked = lockedTerms.has(selectedTerm)

        return (
          <div
            key={code}
            className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-bone shadow-2xs"
          >
            <Link
              to={`/app/courses/${encodeURIComponent(code)}`}
              className="font-mono font-semibold text-gold hover:underline"
              title={name ? `${code} — ${name}` : code}
            >
              {code}
            </Link>
            {name && (
              <span className="hidden max-w-[140px] truncate text-fog sm:inline" title={name}>
                {name}
              </span>
            )}

            {passed ? (
              <span className="inline-flex items-center gap-0.5 rounded bg-green-500/15 px-1.5 py-0.5 text-[11px] font-medium text-green-600 dark:text-green-400">
                <Check size={11} aria-hidden="true" />
                Completed
              </span>
            ) : plannedTerm ? (
              <Link
                to="/app/planner"
                className="inline-flex items-center gap-0.5 rounded bg-gold-soft px-1.5 py-0.5 text-[11px] font-medium text-gold hover:underline"
              >
                <Check size={11} aria-hidden="true" />
                In {plannedTerm}
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1">
                <select
                  aria-label={`Target term for ${code}`}
                  value={selectedTerm}
                  onChange={(e) =>
                    setTermChoices((prev) => ({ ...prev, [code]: e.target.value }))
                  }
                  className="rounded border border-border bg-muted px-1 py-0.5 text-[11px] text-bone outline-none focus:border-gold"
                >
                  {ALL_TERM_IDS.map((termId) => (
                    <option key={termId} value={termId} disabled={lockedTerms.has(termId)}>
                      {termId}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => addCourse(selectedTerm, { code, name })}
                  className="inline-flex items-center gap-0.5 rounded bg-primary px-1.5 py-0.5 text-[11px] font-semibold text-primary-foreground transition hover:brightness-105 disabled:opacity-50"
                  aria-label={`Add ${code} to ${selectedTerm}`}
                >
                  <Plus size={11} aria-hidden="true" />
                  Add
                </button>
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}
