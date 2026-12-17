import { useMemo } from "react"
import { Check } from "lucide-react"
import { Link } from "react-router-dom"
import { useProfileMeta } from "../../lib/data/profile"
import { fmtUnits, useDegreePlan } from "../../lib/data/degreePlan"
import { useCoopPlan } from "../../lib/data/coop"
import { useAcademicRecord } from "../../lib/prereq/record"
import { auditDegreeRequirements } from "../../lib/prereq/degreeAudit"
import { getProgramRequirements } from "../../lib/prereq/requirements"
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

  const audit = useMemo(
    () =>
      req
        ? auditDegreeRequirements({
            requirements: req,
            passedCodes,
            failedCodes,
            plan,
            onlineCourses: coop.plan.onlineCourses,
          })
        : null,
    [req, passedCodes, failedCodes, plan, coop.plan.onlineCourses]
  )

  if (!req || !audit) return null

  return (
    <aside className="space-y-4">
      <div className={`${cardSurface} space-y-3 p-4`}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-bone">My Degree</h2>
          <div className="flex items-center gap-2">
            <Link to="/app/planner/degree" className={`${textLink} inline-flex min-h-7 items-center text-xs`}>
              Details
            </Link>
            {onCollapse && (
              <button
                onClick={onCollapse}
                title="Minimize"
                aria-label="Minimize"
                className="inline-flex size-7 items-center justify-center rounded border border-border text-xs text-fog transition hover:text-bone"
              >
                ✕
              </button>
            )}
          </div>
        </div>
        <MiniBar value={audit.mathUnits} max={req.mathUnits} label="Math units" />
        <MiniBar value={audit.nonMathUnits} max={req.nonMathUnits} label="Non-math units" />
        <MiniBar value={audit.totalUnits} max={req.totalUnits} label="Total units" />
      </div>

      <div className={`${cardSurface} p-4`}>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold uppercase tracking-widest text-fog">
            Required
          </h3>
          {audit.requirementsLeft > 0 && (
            <span className="text-xs text-ash">{audit.requirementsLeft} left</span>
          )}
        </div>
        <ul className="space-y-1.5">
          {audit.groups.map((g, i) => {
            if (g.kind === "choose") {
              return (
                <li key={i} className="text-[13px] text-fog">
                  • {g.label}
                </li>
              )
            }
            const planned =
              !g.complete &&
              ((g.kind === "all" && g.allRemainingPlanned) ||
                (g.kind === "oneOf" && g.plannedOption !== null))
            const codes = g.kind === "all" ? g.courses : g.options
            return (
              <li key={i} className="flex items-start gap-2 text-[13px]">
                <span
                  aria-hidden="true"
                  className={`mt-0.5 inline-flex size-4 flex-shrink-0 items-center justify-center rounded-full ${
                    g.complete
                      ? "bg-green-500 text-white"
                      : planned
                        ? "border border-gold/60 bg-gold/20"
                        : "border border-border text-ash"
                  }`}
                >
                  {g.complete ? <Check size={12} strokeWidth={3} aria-hidden="true" /> : null}
                </span>
                <span className="sr-only">
                  {g.complete ? "Complete" : planned ? "Planned" : "Incomplete"}
                </span>
                <span className="text-fog">
                  {codes.map((c) => c.code).join(g.kind === "all" ? " + " : " / ")}
                </span>
              </li>
            )
          })}
        </ul>
      </div>
    </aside>
  )
}
