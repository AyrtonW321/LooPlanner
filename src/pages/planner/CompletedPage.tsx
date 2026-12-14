import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import CourseSearch from "../../components/CourseSearch"
import { completedTerms } from "../../lib/data/degreePlan"
import { useDegreePlan } from "../../lib/data/degreePlan"
import { useProfileMeta } from "../../lib/data/profile"
import { isFailing, parseTranscript, useCompleted, type CompletedCourse } from "../../lib/data/completed"
import { cardSurface, inputSurface, primaryButton, subtleButton, textLink } from "../../lib/ui"

function GradeBadge({ grade }: { grade: number | null | undefined }) {
  if (grade === undefined)
    return <span className="rounded border border-gold/40 bg-gold/10 px-1.5 py-0.5 text-[10px] text-gold">No grade</span>
  if (grade === null)
    return <span className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] text-fog">CR</span>
  return isFailing(grade) ? (
    <span className="rounded border border-red-500/40 bg-red-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-red-300">Fail</span>
  ) : (
    <span className="rounded border border-green-500/40 bg-green-500/10 px-1.5 py-0.5 text-[10px] text-green-300">Pass</span>
  )
}

export default function CompletedPage() {
  const { plan, setGrade: setPlanGrade } = useDegreePlan()
  const { meta } = useProfileMeta()
  const { completed, loading, add, remove, addMany } = useCompleted()

  const [transcriptText, setTranscriptText] = useState("")
  const [parsedCourses, setParsedCourses] = useState<CompletedCourse[] | null>(null)
  const [showImport, setShowImport] = useState(false)

  const completedTermIds = useMemo(() => completedTerms(meta?.currentTerm), [meta?.currentTerm])
  const plannedInCompletedTerms = useMemo(
    () => new Set(completedTermIds.flatMap((term) => (plan[term] ?? []).map((course) => course.code))),
    [completedTermIds, plan]
  )
  const otherCompletedCourses = useMemo(
    () => completed.filter((course) => !plannedInCompletedTerms.has(course.code)),
    [completed, plannedInCompletedTerms]
  )

  if (loading) {
    return (
      <div className="flex justify-center py-20 text-fog">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-gold" />
      </div>
    )
  }

  const gradeCls =
    "w-12 rounded-lg border border-border bg-muted px-2 py-1 text-right text-sm text-bone outline-none focus:border-gold/60"

  // Planned occurrence grade (independent per term).
  const planGradeInput = (term: string, code: string, grade: number | null | undefined) => (
    <div className="ml-auto flex w-36 flex-shrink-0 items-center justify-end gap-2">
      <div className="flex items-center gap-1">
        <input
          type="number"
          min={0}
          max={100}
          value={typeof grade === "number" ? grade : ""}
          onChange={(e) => {
            const v = e.target.value.trim()
            if (v === "") return setPlanGrade(term, code, undefined)
            const g = Math.max(0, Math.min(100, Math.round(Number(v))))
            if (!Number.isNaN(g)) setPlanGrade(term, code, g)
          }}
          placeholder="—"
          className={gradeCls}
          title="Final grade (%)"
          aria-label={`Final grade for ${code}, ${term} (%)`}
        />
        <span className="w-3 text-xs text-ash">{typeof grade === "number" ? "%" : ""}</span>
      </div>
      <GradeBadge grade={grade} />
    </div>
  )

  // Standalone completed course grade (keyed by code).
  const setCompletedGrade = (code: string, name: string | undefined, value: string) => {
    const v = value.trim()
    if (v === "") return remove(code)
    const g = Math.max(0, Math.min(100, Math.round(Number(v))))
    if (!Number.isNaN(g)) add({ code, name, grade: g })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-bone">Grades &amp; Completed Courses</h1>
          <p className="mt-1 text-sm text-fog">
            Enter grades for terms you've finished. Below 50% is a fail and must be retaken.
          </p>
        </div>
        <button onClick={() => setShowImport((v) => !v)} className={`${subtleButton} px-4 py-2 text-sm font-medium`}>
          {showImport ? "Close import" : "Import transcript"}
        </button>
      </div>

      {/* Transcript import */}
      {showImport && (
        <div className={`${cardSurface} space-y-3 p-5`}>
          <p className="text-sm text-fog">
            Paste your unofficial transcript (from Quest). We'll pull out course codes and grades.
          </p>
          <textarea
            aria-label="Pasted transcript text"
        value={transcriptText}
        onChange={(event) => setTranscriptText(event.target.value)}
            rows={5}
            placeholder="MATH 135  Algebra for Honours Mathematics  0.50  0.50  92 …"
            className={`${inputSurface} font-mono`}
          />
          <div className="flex gap-2">
            <button onClick={() => setParsedCourses(parseTranscript(transcriptText))} disabled={!transcriptText.trim()} className={`${subtleButton} px-4 py-2 text-sm font-medium`}>
              Parse
            </button>
            {parsedCourses && parsedCourses.length > 0 && (
              <button
                onClick={() => {
                  addMany(parsedCourses)
                  setParsedCourses(null)
                  setTranscriptText("")
                  setShowImport(false)
                }}
                className={`${primaryButton} px-4 py-2 text-sm`}
              >
                Import {parsedCourses.length} course{parsedCourses.length === 1 ? "" : "s"}
              </button>
            )}
          </div>
          {parsedCourses && (
            <div className="rounded-lg border border-border bg-muted p-3">
              {parsedCourses.length === 0 ? (
                <p className="text-sm text-fog">No courses detected.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {parsedCourses.map((course) => (
                    <span key={course.code} className="rounded-full border border-border bg-muted px-2.5 py-1 text-xs">
                      <span className="font-mono font-bold text-gold">{course.code}</span>
                      <span className="ml-1.5 text-fog">{course.grade ?? "CR"}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Term-by-term grade entry */}
      {!meta?.currentTerm ? (
        <div className={`${cardSurface} p-6 text-sm text-fog`}>
          Set your current term in{" "}
          <Link to="/app/profile" className={textLink}>your profile</Link>{" "}
          so we know which terms you've completed.
        </div>
      ) : completedTermIds.length === 0 ? (
        <div className={`${cardSurface} p-6 text-sm text-fog`}>
          You're in your first term — no completed terms yet.
        </div>
      ) : (
        <div className="space-y-4">
          {completedTermIds.map((term) => {
            const courses = plan[term] ?? []
            return (
              <div key={term} className={`${cardSurface} p-5`}>
                <h2 className="mb-3 font-mono text-sm font-bold text-bone">{term}</h2>
                {courses.length === 0 ? (
                  <p className="text-xs text-ash">No courses planned for this term.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {courses.map((c) => (
                      <li key={c.code} className="flex items-center gap-3 py-2.5">
                        <span className="font-mono text-sm font-bold text-gold">{c.code}</span>
                        <span className="min-w-0 flex-1 truncate text-sm text-fog">{c.name}</span>
                        {planGradeInput(term, c.code, c.grade)}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Courses not in your plan (e.g. transcript imports) */}
      <div className={`${cardSurface} p-5`}>
        <h2 className="mb-1 text-sm font-semibold text-bone">Other completed courses</h2>
        <p className="mb-3 text-xs text-fog">Courses you've finished that aren't in a completed term of your plan.</p>
        <div className="mb-3">
          <CourseSearch placeholder="Add a completed course…" onPick={(c) => add({ code: c.code, name: c.name, grade: null })} />
        </div>
          {otherCompletedCourses.length === 0 ? (
          <p className="text-sm text-fog">Nothing here.</p>
        ) : (
          <ul className="divide-y divide-border">
            {otherCompletedCourses.map((course) => (
              <li key={course.code} className="flex items-center gap-3 py-2.5">
                <span className="font-mono text-sm font-bold text-gold">{course.code}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-fog">{course.name ?? ""}</span>
                <div className="ml-auto flex w-36 flex-shrink-0 items-center justify-end gap-2">
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={typeof course.grade === "number" ? course.grade : ""}
                      onChange={(event) => setCompletedGrade(course.code, course.name, event.target.value)}
                      placeholder="—"
                      className={gradeCls}
                      title="Final grade (%)"
                      aria-label={`Final grade for ${course.code} (%)`}
                    />
                    <span className="w-3 text-xs text-ash">{typeof course.grade === "number" ? "%" : ""}</span>
                  </div>
                  <GradeBadge grade={course.grade} />
                </div>
                <button onClick={() => remove(course.code)} className="inline-flex size-6 flex-shrink-0 items-center justify-center rounded text-xs text-ash transition hover:text-red-400" aria-label={`Remove ${course.code}`}>✕</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
