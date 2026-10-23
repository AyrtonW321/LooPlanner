import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import CourseSearch from "../../components/CourseSearch"
import { completedTerms } from "../../lib/degreePlan"
import { useDegreePlan } from "../../lib/degreePlan"
import { useProfileMeta } from "../../lib/profile"
import { isFailing, parseTranscript, useCompleted, type CompletedCourse } from "../../lib/completed"
import { cardSurface, inputSurface, primaryButton, subtleButton } from "../../lib/ui"

function GradeBadge({ grade }: { grade: number | null | undefined }) {
  if (grade === undefined)
    return <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-300">No grade</span>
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

  const [raw, setRaw] = useState("")
  const [parsed, setParsed] = useState<CompletedCourse[] | null>(null)
  const [showImport, setShowImport] = useState(false)

  const done = useMemo(() => completedTerms(meta?.currentTerm), [meta?.currentTerm])
  const plannedInDone = useMemo(
    () => new Set(done.flatMap((t) => (plan[t] ?? []).map((c) => c.code))),
    [done, plan]
  )
  const others = useMemo(() => completed.filter((c) => !plannedInDone.has(c.code)), [completed, plannedInDone])

  if (loading) {
    return (
      <div className="flex justify-center py-20 text-fog">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-yellow-400" />
      </div>
    )
  }

  const gradeCls =
    "w-16 rounded-lg border border-border bg-muted px-2 py-1 text-center text-sm text-bone outline-none focus:border-yellow-500/60"

  // Planned occurrence grade (independent per term).
  const planGradeInput = (term: string, code: string, grade: number | null | undefined) => (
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
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            rows={5}
            placeholder="MATH 135  Algebra for Honours Mathematics  0.50  0.50  92 …"
            className={`${inputSurface} font-mono`}
          />
          <div className="flex gap-2">
            <button onClick={() => setParsed(parseTranscript(raw))} disabled={!raw.trim()} className={`${subtleButton} px-4 py-2 text-sm font-medium`}>
              Parse
            </button>
            {parsed && parsed.length > 0 && (
              <button
                onClick={() => {
                  addMany(parsed)
                  setParsed(null)
                  setRaw("")
                  setShowImport(false)
                }}
                className={`${primaryButton} px-4 py-2 text-sm`}
              >
                Import {parsed.length} course{parsed.length === 1 ? "" : "s"}
              </button>
            )}
          </div>
          {parsed && (
            <div className="rounded-lg border border-border bg-muted p-3">
              {parsed.length === 0 ? (
                <p className="text-sm text-fog">No courses detected.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {parsed.map((c) => (
                    <span key={c.code} className="rounded-full border border-border bg-muted px-2.5 py-1 text-xs">
                      <span className="font-mono font-bold text-gold">{c.code}</span>
                      <span className="ml-1.5 text-fog">{c.grade ?? "CR"}</span>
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
          <Link to="/app/profile" className="text-gold hover:text-gold">your profile</Link>{" "}
          so we know which terms you've completed.
        </div>
      ) : done.length === 0 ? (
        <div className={`${cardSurface} p-6 text-sm text-fog`}>
          You're in your first term — no completed terms yet.
        </div>
      ) : (
        <div className="space-y-4">
          {done.map((term) => {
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
                        <GradeBadge grade={c.grade} />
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
        {others.length === 0 ? (
          <p className="text-sm text-fog">Nothing here.</p>
        ) : (
          <ul className="divide-y divide-border">
            {others.map((c) => (
              <li key={c.code} className="flex items-center gap-3 py-2.5">
                <span className="font-mono text-sm font-bold text-gold">{c.code}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-fog">{c.name ?? ""}</span>
                <GradeBadge grade={c.grade} />
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={typeof c.grade === "number" ? c.grade : ""}
                  onChange={(e) => setCompletedGrade(c.code, c.name, e.target.value)}
                  placeholder="—"
                  className={gradeCls}
                  title="Final grade (%)"
                  aria-label={`Final grade for ${c.code} (%)`}
                />
                <button onClick={() => remove(c.code)} className="flex-shrink-0 text-xs text-ash transition hover:text-red-400" aria-label={`Remove ${c.code}`}>✕</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
