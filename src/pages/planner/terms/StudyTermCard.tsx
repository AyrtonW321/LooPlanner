import { Fragment, type Dispatch, type SetStateAction } from "react"
import { isFailing } from "../../../lib/data/completed"
import CourseSearch from "../../../components/CourseSearch"
import LeadsToPopover from "../../../components/LeadsToPopover"
import { fmtUnits, useDegreePlan } from "../../../lib/data/degreePlan"
import type { CoopSlot } from "../../../lib/data/coop"
import { estimateCredit, formatPrereqClause, statusForClauses, type PrereqStatus } from "../../../lib/prereq/requirements"
import type { usePrereqIndex } from "../../../lib/prereq/usePrereq"
import { cardSurface } from "../../../lib/ui"
import CourseMenu from "./CourseMenu"
import type { TermDrag } from "./useTermDrag"

export type TermWarningNote = { id: string; detail: string }

const STATUS_DOT: Record<PrereqStatus, string> = {
  met: "bg-green-400",
  grade: "bg-primary",
  missing: "bg-red-400",
}

type PlanApi = ReturnType<typeof useDegreePlan>
type PrereqApi = ReturnType<typeof usePrereqIndex>

type Props = {
  slot: CoopSlot
  courses: PlanApi["plan"][string]
  have: Set<string>
  bestGrades: Map<string, number>
  locked: boolean
  isCurrent: boolean
  isDone: boolean
  season?: string
  warnings?: TermWarningNote[]
  dnd: TermDrag
  menuKey: string | null
  setMenuKey: Dispatch<SetStateAction<string | null>>
  adjacentUnlockedTerm: (label: string, dir: -1 | 1) => string | null
  resolve: PrereqApi["resolve"]
  leadsTo: PrereqApi["leadsTo"]
  onOpen: (code: string) => void
  onEditGrade: () => void
  addCourse: PlanApi["addCourse"]
  removeCourse: PlanApi["removeCourse"]
  moveCourse: PlanApi["moveCourse"]
  toggleLock: PlanApi["toggleLock"]
}

export default function StudyTermCard({
  slot, courses, have, bestGrades, locked, isCurrent, isDone, season, warnings = [], dnd, menuKey, setMenuKey,
  adjacentUnlockedTerm, resolve, leadsTo, onOpen, onEditGrade, addCourse, removeCourse, moveCourse, toggleLock,
}: Props) {
  const { drag, hover, setDrag, setHover, reset, drop } = dnd
  const isTarget = !!drag && !locked

  // Green insertion line shown between courses while dragging.
  const indicator = (i: number) =>
    drag && hover?.term === slot.label && hover.index === i ? (
      <li className="my-0.5 h-0.5 rounded-full bg-green-400" />
    ) : null

  return (
    <div
      onDragOver={(e) => {
        if (!isTarget) return
        e.preventDefault()
        e.dataTransfer.dropEffect = "move"
        if (courses.length === 0) setHover({ term: slot.label, index: 0 })
      }}
      onDrop={(e) => {
        e.preventDefault()
        drop(slot.label)
      }}
      className={`${cardSurface} p-4 transition-shadow ${
        isTarget && drag?.from !== slot.label ? "border-gold/30" : ""
      }`}
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="flex items-center gap-2">
          <span className="font-mono text-sm font-bold text-bone">{slot.label}</span>
          {season && <span className="text-xs text-ash">{season}</span>}
          {isCurrent && (
            <span className="rounded-full border border-gold/40 bg-gold/10 px-1.5 text-[10px] font-semibold text-gold">
              Current
            </span>
          )}
        </span>
        <span className="flex items-center gap-2">
          <span className="text-xs text-ash">
            {fmtUnits(courses.reduce((u, c) => u + estimateCredit(c.code), 0))} units
          </span>
          <button
            onClick={() => toggleLock(slot.label)}
            title={locked ? "Unlock term" : "Lock term (no more courses)"}
            className={`inline-flex size-6 items-center justify-center rounded text-xs transition ${locked ? "text-gold" : "text-ash hover:text-mist"}`}
            aria-label={locked ? "Unlock term" : "Lock term"}
          >
            {locked ? "🔒" : "🔓"}
          </button>
        </span>
      </div>

      {courses.length === 0 ? (
        <ul>
          {indicator(0)}
          <li className="py-2 text-xs text-ash">Drag or search to add courses.</li>
        </ul>
      ) : (
        <ul>
          {courses.map((crs, i) => {
            const clauses = resolve(crs.code)
            const status = statusForClauses(clauses, have, bestGrades)
            const lt = leadsTo(crs.code)
            const tip = [
              status === "met" ? "Prerequisites met" : status === "grade" ? "Prereq needs a grade" : "Missing a prerequisite",
              clauses.length
                ? `Prereqs: ${clauses
                    .map((cl) => formatPrereqClause(cl, "+"))
                    .join("; and ")}`
                : "No prerequisites",
            ].filter(Boolean).join("\n")
            const key = `${slot.label}:${crs.code}`

            return (
              <Fragment key={crs.code}>
                {indicator(i)}
                <li
                  draggable
                  onDragStart={(e) => {
                    setDrag({ from: slot.label, code: crs.code })
                    e.dataTransfer.effectAllowed = "move"
                    e.dataTransfer.setData("text/plain", crs.code)
                  }}
                  onDragEnd={reset}
                  onDragOver={(e) => {
                    if (!drag) return
                    e.preventDefault()
                    const r = e.currentTarget.getBoundingClientRect()
                    const before = e.clientY < r.top + r.height / 2
                    setHover({ term: slot.label, index: before ? i : i + 1 })
                  }}
                  className="relative flex cursor-grab items-center gap-2 rounded-md border border-transparent px-1 py-1.5 transition hover:border-border hover:bg-muted focus-within:border-border focus-within:bg-muted active:cursor-grabbing"
                >
                  <span className={`h-2.5 w-2.5 flex-shrink-0 rounded-full ${STATUS_DOT[status]}`} title={tip} />
                  <button
                    onClick={() => setMenuKey((k) => (k === key ? null : key))}
                    aria-haspopup="menu"
                    aria-expanded={menuKey === key}
                    className="flex min-h-6 min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <span className="flex-shrink-0 font-mono text-xs font-bold text-gold">{crs.code}</span>
                    <span className="truncate text-xs text-fog">{crs.name}</span>
                  </button>

                  {isDone && typeof crs.grade === "number" && isFailing(crs.grade) && (
                    <span className="flex-shrink-0 rounded border border-red-500/40 bg-red-500/10 px-1.5 text-[10px] font-semibold text-red-300">Fail</span>
                  )}

                  {lt.length > 0 && <LeadsToPopover codes={lt} />}
                  <button
                    onClick={() => removeCourse(slot.label, crs.code)}
                    className="inline-flex size-6 flex-shrink-0 items-center justify-center rounded text-xs text-ash transition hover:text-red-400"
                    aria-label={`Remove ${crs.code}`}
                  >
                    ✕
                  </button>

                  {menuKey === key && (
                    <CourseMenu
                      prevTerm={adjacentUnlockedTerm(slot.label, -1)}
                      nextTerm={adjacentUnlockedTerm(slot.label, 1)}
                      onInfo={() => { setMenuKey(null); onOpen(crs.code) }}
                      onEditGrade={() => { setMenuKey(null); onEditGrade() }}
                      onMove={(term) => { setMenuKey(null); moveCourse(slot.label, term, crs.code) }}
                    />
                  )}
                </li>
              </Fragment>
            )
          })}
          {indicator(courses.length)}
        </ul>
      )}

      {warnings.length > 0 && (
        <ul
          aria-label={`Warnings for ${slot.label}`}
          className="mt-2 space-y-1 rounded-lg border border-gold/30 bg-gold/10 px-2.5 py-2 text-xs text-alert-warn"
        >
          {warnings.map((w) => (
            <li key={w.id}>{w.detail}</li>
          ))}
        </ul>
      )}

      <div className="mt-2">
        {locked ? (
          <p className="rounded-lg border border-border bg-muted px-3 py-2 text-center text-xs text-ash">
            🔒 Locked — unlock to add courses
          </p>
        ) : (
          <CourseSearch placeholder="Search to add a course…" onPick={(c) => addCourse(slot.label, c)} />
        )}
      </div>
    </div>
  )
}
