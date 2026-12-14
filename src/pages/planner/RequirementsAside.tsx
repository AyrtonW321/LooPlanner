import { useMemo } from "react"
import { Check } from "lucide-react"
import { Link } from "react-router-dom"
import { useProfileMeta } from "../../lib/data/profile"
import { fmtUnits, useDegreePlan } from "../../lib/data/degreePlan"
import { useCoopPlan } from "../../lib/data/coop"
import { useAcademicRecord } from "../../lib/prereq/record"
import {
  estimateCredit,
  getProgramRequirements,
  isMathCourse,
} from "../../lib/prereq/requirements"
import { cardSurface, textLink } from "../../lib/ui"

function MiniBar({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = Math.min(100, Math.round((value / max) * 100))
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[13px]">
        <span className="text-fog">{label}</span>
        <span className="text-ash">
          {fmtUnits(value)}/{fmtUnits(max)}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

/** Compact "My Degree" summary shown alongside the planner. */
export default function RequirementsAside({ onCollapse }: { onCollapse?: () => void }) {
  const { meta } = useProfileMeta()
  const { plan } = useDegreePlan()
  const coop = useCoopPlan()
  const { passedCodes, failedCodes } = useAcademicRecord()
  const req = getProgramRequirements(meta?.program)

  // Passed/CR completed courses + planned courses, excluding failed ones
  // (which earn no credit).
  const have = useMemo(() => {
    const set = new Set<string>(passedCodes)
    for (const list of Object.values(plan))
      for (const c of list) if (!failedCodes.has(c.code)) set.add(c.code)
    for (const list of Object.values(coop.plan.onlineCourses)) for (const c of list) set.add(c.code)
    return set
  }, [plan, coop.plan.onlineCourses, passedCodes, failedCodes])

  const { math, nonMath } = useMemo(() => {
    let m = 0
    let nm = 0
    for (const code of have) {
      const u = estimateCredit(code)
      if (isMathCourse(code)) m += u
      else nm += u
    }
    return { math: m, nonMath: nm }
  }, [have])

  if (!req) return null

  return (
    <aside className="space-y-4">
      <div className={`${cardSurface} space-y-3 p-4`}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-bone">My Degree</h2>
          <div className="flex items-center gap-2">
            <Link to="/app/planner/degree" className={`${textLink} inline-flex min-h-6 items-center text-xs`}>
              Details
            </Link>
            {onCollapse && (
              <button
                onClick={onCollapse}
                title="Minimize"
                aria-label="Minimize"
                className="inline-flex size-6 items-center justify-center rounded border border-border text-xs text-fog transition hover:text-bone"
              >
                ✕
              </button>
            )}
          </div>
        </div>
        <MiniBar value={math} max={req.mathUnits} label="Math units" />
        <MiniBar value={nonMath} max={req.nonMathUnits} label="Non-math units" />
        <MiniBar value={math + nonMath} max={req.totalUnits} label="Total units" />
      </div>

      <div className={`${cardSurface} p-4`}>
        <h3 className="mb-2 text-sm font-semibold uppercase tracking-widest text-fog">
          Required
        </h3>
        <ul className="space-y-1.5">
          {req.groups.map((g, i) => {
            if (g.kind === "choose") {
              return (
                <li key={i} className="text-[13px] text-fog">
                  • {g.label}
                </li>
              )
            }
            const done =
              g.kind === "all"
                ? g.courses.every((c) => have.has(c.code))
                : g.courses.some((c) => have.has(c.code))
            return (
              <li key={i} className="flex items-start gap-2 text-[13px]">
                <span aria-hidden="true" className={`mt-0.5 inline-flex size-4 flex-shrink-0 items-center justify-center rounded-full ${done ? "bg-green-500 text-white" : "border border-border text-ash"}`}>
                  {done ? <Check size={12} strokeWidth={3} aria-hidden="true" /> : null}
                </span>
                <span className="sr-only">{done ? "Complete" : "Incomplete"}</span>
                <span className="text-fog">
                  {g.courses.map((c) => c.code).join(g.kind === "all" ? " + " : " / ")}
                </span>
              </li>
            )
          })}
        </ul>
      </div>
    </aside>
  )
}
