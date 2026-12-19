import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { completedTerms, useDegreePlan } from "../../lib/data/degreePlan"
import { useCoopPlan } from "../../lib/data/coop"
import { useAcademicRecord } from "../../lib/prereq/record"
import { useProfileMeta } from "../../lib/data/profile"
import { getProgramRequirements } from "../../lib/prereq/requirements"
import { usePrereqIndex } from "../../lib/prereq/usePrereq"
import { useCourseRatings } from "../../lib/catalog/uwflow"
import { computeTermSeasonWarnings, deriveTermSeasons, useOfferedSeasons } from "../../lib/catalog/offered"
import { computeTermLoadWarnings } from "../../lib/schedule/planLoad"
import RequirementsAside from "./RequirementsAside"
import StudyTermCard from "./terms/StudyTermCard"
import WorkTermCard from "./terms/WorkTermCard"
import { useTermDrag } from "./terms/useTermDrag"

export default function PlannerTerms() {
  const navigate = useNavigate()
  const { plan, lockedTerms, loading, addCourse, removeCourse, moveCourse, toggleLock } = useDegreePlan()
  const { meta } = useProfileMeta()
  const coop = useCoopPlan()
  const { resolve, leadsTo } = usePrereqIndex()
  const { passedCodes, failedCodes, bestGrades } = useAcademicRecord()
  const slots = coop.slots
  const dnd = useTermDrag(moveCourse)
  const [asideOpen, setAsideOpen] = useState(true)
  const [menuKey, setMenuKey] = useState<string | null>(null)

  const doneTerms = useMemo(() => new Set(completedTerms(meta?.currentTerm)), [meta?.currentTerm])
  const studyTermLabels = useMemo(() => slots.filter((s) => s.type === "study").map((s) => s.label), [slots])

  const activePlannedCodes = useMemo(() => {
    const codes: string[] = []
    for (const label of studyTermLabels) {
      if (doneTerms.has(label)) continue
      for (const c of plan[label] ?? []) codes.push(c.code)
    }
    return codes
  }, [studyTermLabels, doneTerms, plan])
  const { ratings } = useCourseRatings(activePlannedCodes)
  const offered = useOfferedSeasons()
  const termSeasons = useMemo(
    () => deriveTermSeasons(slots, meta?.gradTerm),
    [slots, meta?.gradTerm]
  )

  // Close the course Info/Edit menu on Escape (the click-away backdrop is mouse-only).
  useEffect(() => {
    if (!menuKey) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuKey(null)
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [menuKey])

  /** Nearest unlocked study term before/after `label`, or null if none. */
  const adjacentUnlockedTerm = (label: string, dir: -1 | 1): string | null => {
    const i = studyTermLabels.indexOf(label)
    for (let j = i + dir; j >= 0 && j < studyTermLabels.length; j += dir) {
      if (!lockedTerms.has(studyTermLabels[j])) return studyTermLabels[j]
    }
    return null
  }

  // Cumulative course codes taken before each slot. Seeded with passed
  // completed courses; failed courses earn no credit and are excluded.
  const haveBeforeSlot = useMemo(() => {
    const map: Record<string, Set<string>> = {}
    const acc = new Set<string>(passedCodes)
    for (const slot of slots) {
      map[slot.id] = new Set(acc)
      if (slot.type === "study")
        for (const c of plan[slot.label] ?? []) if (!failedCodes.has(c.code)) acc.add(c.code)
      if (slot.type === "work") for (const c of coop.plan.onlineCourses[slot.id] ?? []) acc.add(c.code)
    }
    return map
  }, [slots, plan, coop.plan.onlineCourses, passedCodes, failedCodes])

  if (loading || coop.loading) {
    return (
      <div className="flex justify-center py-20 text-fog">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-gold" />
      </div>
    )
  }

  const open = (code: string) => navigate(`/app/courses/${encodeURIComponent(code)}`)

  // Same condition RequirementsAside uses internally (`!req` -> null) so the
  // grid track never reserves 320px for an aside that renders nothing.
  const hasProgram = !!getProgramRequirements(meta?.program)
  const showAside = hasProgram && asideOpen

  return (
    <div className={`grid grid-cols-1 gap-6 ${showAside ? "lg:grid-cols-[minmax(0,1fr)_320px] min-[90rem]:grid-cols-[minmax(0,1fr)_380px]" : ""}`}>
      {/* Click-away backdrop for the course menu */}
      {menuKey && <div className="fixed inset-0 z-30" onClick={() => setMenuKey(null)} />}
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-bone">Planner</h1>
            <p className="mt-1 text-sm text-fog">
              Drag courses to reorder or move terms · click a course for details
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-fog">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-green-400" /> Met</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-primary" /> Needs grade</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-red-400" /> Missing</span>
            <span><span className="font-mono text-mist">→N</span>: courses this unlocks</span>
            {hasProgram && !asideOpen && (
              <button
                onClick={() => setAsideOpen(true)}
                className="rounded-lg border border-border bg-muted px-3 py-1.5 font-medium text-mist transition hover:border-gold/30 hover:text-gold"
              >
                Show My Degree
              </button>
            )}
          </div>
        </div>

        {/* At most two per row; one when the column is too narrow to show course names. */}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(max(min(20rem,100%),calc(50%-0.5rem)),1fr))] gap-4">
          {slots.map((slot) =>
            slot.type === "study" ? (
              <StudyTermCard
                key={slot.id}
                slot={slot}
                courses={plan[slot.label] ?? []}
                have={haveBeforeSlot[slot.id] ?? new Set<string>()}
                bestGrades={bestGrades}
                locked={lockedTerms.has(slot.label)}
                isCurrent={slot.label === meta?.currentTerm}
                isDone={doneTerms.has(slot.label)}
                season={termSeasons[slot.label]}
                warnings={
                  doneTerms.has(slot.label)
                    ? []
                    : [
                        ...computeTermLoadWarnings({
                          term: slot.label,
                          codes: (plan[slot.label] ?? []).map((c) => c.code),
                          haveBefore: haveBeforeSlot[slot.id] ?? new Set<string>(),
                          resolve,
                          ratings,
                        }),
                        ...computeTermSeasonWarnings({
                          term: slot.label,
                          codes: (plan[slot.label] ?? []).map((c) => c.code),
                          termSeason: termSeasons[slot.label],
                          offered,
                        }),
                      ]
                }
                dnd={dnd}
                menuKey={menuKey}
                setMenuKey={setMenuKey}
                adjacentUnlockedTerm={adjacentUnlockedTerm}
                resolve={resolve}
                leadsTo={leadsTo}
                onOpen={open}
                onEditGrade={() => navigate("/app/planner/completed")}
                addCourse={addCourse}
                removeCourse={removeCourse}
                moveCourse={moveCourse}
                toggleLock={toggleLock}
              />
            ) : slot.type === "work" ? (
              <WorkTermCard key={slot.id} slot={slot} coop={coop} onOpen={open} />
            ) : null
          )}
        </div>
      </div>

      {showAside && (
        <div className="lg:sticky lg:top-20 lg:self-start">
          <RequirementsAside onCollapse={() => setAsideOpen(false)} />
        </div>
      )}
    </div>
  )
}
