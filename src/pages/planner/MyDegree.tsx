import { useMemo } from "react"
import { Check } from "lucide-react"
import { Link } from "react-router-dom"
import { useProfileMeta } from "../../lib/data/profile"
import { fmtUnits, useDegreePlan } from "../../lib/data/degreePlan"
import { useAcademicRecord } from "../../lib/prereq/record"
import {
  BMATH_DEGREE_LEVEL,
  estimateCredit,
  getProgramRequirements,
  isMathCourse,
  type ReqGroup,
} from "../../lib/prereq/requirements"
import { cardSurface, textLink } from "../../lib/ui"

function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = Math.min(100, Math.round((value / max) * 100))
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-fog">{label}</span>
        <span className="text-fog">
          {fmtUnits(value)} / {fmtUnits(max)} units
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-all duration-700"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

function GroupCard({ group, have }: { group: ReqGroup; have: Set<string> }) {
  if (group.kind === "choose") {
    return (
      <div className="rounded-lg border border-border bg-muted px-4 py-3">
        <p className="text-sm text-mist">{group.label}</p>
        <p className="mt-0.5 text-[13px] text-ash">Tracked manually</p>
      </div>
    )
  }

  const done =
    group.kind === "all"
      ? group.courses.every((c) => have.has(c.code))
      : group.courses.some((c) => have.has(c.code))

  return (
    <div className="rounded-lg border border-border bg-muted px-4 py-3">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-medium text-mist">{group.label}</p>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
            done
              ? "border border-green-500/30 bg-green-500/10 text-green-400"
              : "border border-border bg-muted text-fog"
          }`}
        >
          {done ? "Complete" : group.kind === "all" ? "All required" : "Choose one"}
        </span>
      </div>
      <ul className="space-y-1">
        {group.courses.map((c) => {
          const has = have.has(c.code)
          return (
            <li key={c.code} className="flex items-center gap-2 text-sm">
              <span aria-hidden="true" className={`inline-flex size-4 flex-shrink-0 items-center justify-center rounded-full ${has ? "bg-green-500 text-white" : "border border-border text-ash"}`}>
                {has ? <Check size={12} strokeWidth={3} aria-hidden="true" /> : null}
              </span>
              <span className="sr-only">{has ? "Complete" : "Incomplete"}</span>
              <span className="font-mono text-sm font-bold text-gold">{c.code}</span>
              <span className="truncate text-[13px] text-fog">{c.name}</span>
        {c.credit && <span className="ml-auto text-xs text-ash">{c.credit}</span>}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export default function MyDegree() {
  const { meta } = useProfileMeta()
  const { plan } = useDegreePlan()
  const { passedCodes, failedCodes } = useAcademicRecord()

  // Passed completed + planned courses, excluding failed ones (no credit).
  const have = useMemo(() => {
    const set = new Set<string>(passedCodes)
    for (const list of Object.values(plan))
      for (const course of list) if (!failedCodes.has(course.code)) set.add(course.code)
    return set
  }, [plan, passedCodes, failedCodes])

  const { mathUnits, nonMathUnits } = useMemo(() => {
    let mathCreditUnits = 0
    let nonMathCreditUnits = 0
    for (const code of have) {
      const creditUnits = estimateCredit(code)
      if (isMathCourse(code)) mathCreditUnits += creditUnits
      else nonMathCreditUnits += creditUnits
    }
    return { mathUnits: mathCreditUnits, nonMathUnits: nonMathCreditUnits }
  }, [have])

  const req = getProgramRequirements(meta?.program)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-bone">
          {meta?.program || "My Degree"}
        </h1>
        {req && <p className="mt-1 text-sm text-fog">{req.degree}</p>}
      </div>

      {!req ? (
        <div className={`${cardSurface} p-8 text-center`}>
          <p className="text-sm text-fog">
            Structured requirements for{" "}
            <span className="text-bone">{meta?.program || "your program"}</span> haven't
            been added yet.
          </p>
          <p className="mt-2 text-[13px] text-ash">
            The Bachelor of Mathematics degree-level requirements below still apply.
          </p>
        </div>
      ) : (
        <>
          {/* Graduation progress */}
          <div className={`${cardSurface} space-y-4 p-5`}>
            <h2 className="text-sm font-semibold text-bone">Graduation Requirements</h2>
            <ProgressBar value={mathUnits} max={req.mathUnits} label="Math units" />
            <ProgressBar value={nonMathUnits} max={req.nonMathUnits} label="Non-math units" />
            <ProgressBar
              value={mathUnits + nonMathUnits}
              max={req.totalUnits}
              label="Total units"
            />
            <ul className="mt-2 space-y-1">
              {req.graduationRequirements.map((g, i) => (
                <li key={i} className="flex gap-2 text-[13px] text-fog">
                  <span className="text-ash">•</span>
                  {g}
                </li>
              ))}
            </ul>
            <p className="text-[13px] text-ash">
              Units are estimated from your{" "}
              <Link to="/app/planner" className={textLink}>
                planned courses
              </Link>
              .
            </p>
          </div>

          {/* Systems of study + averages */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className={`${cardSurface} p-5`}>
              <h2 className="mb-2 text-sm font-semibold text-bone">Systems of Study</h2>
              <ul className="space-y-1 text-sm text-fog">
                {req.systemsOfStudy.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
            <div className={`${cardSurface} p-5`}>
              <h2 className="mb-2 text-sm font-semibold text-bone">Minimum Averages</h2>
              <ul className="space-y-1 text-sm text-fog">
                {req.minAverages.map((a, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-ash">•</span>
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Required courses */}
          <div className={`${cardSurface} p-5`}>
            <h2 className="mb-3 text-sm font-semibold text-bone">Required Courses</h2>
            <div className="space-y-3">
              {req.groups.map((g, i) => (
                <GroupCard key={i} group={g} have={have} />
              ))}
            </div>
          </div>
        </>
      )}

      {/* Degree-level requirements (always shown) */}
      <div className={`${cardSurface} p-5`}>
        <h2 className="mb-3 text-sm font-semibold text-bone">
          Bachelor of Mathematics — Degree-Level Requirements
        </h2>
        <ul className="space-y-1.5">
          {BMATH_DEGREE_LEVEL.map((r, i) => (
            <li key={i} className="flex gap-2 text-sm text-fog">
              <span className="text-ash">•</span>
              {r}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
