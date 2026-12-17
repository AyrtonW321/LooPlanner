import { useMemo } from "react"
import { Check } from "lucide-react"
import { Link } from "react-router-dom"
import { useCoopPlan } from "../../lib/data/coop"
import { fmtUnits, useDegreePlan } from "../../lib/data/degreePlan"
import { useProfileMeta } from "../../lib/data/profile"
import {
  auditDegreeRequirements,
  formatWhatsLeftSummary,
  type AuditedGroup,
  type DegreeAudit,
} from "../../lib/prereq/degreeAudit"
import { useAcademicRecord } from "../../lib/prereq/record"
import {
  BMATH_DEGREE_LEVEL,
  getProgramRequirements,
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

function WhatsLeftCard({ audit }: { audit: DegreeAudit }) {
  const headline = formatWhatsLeftSummary(audit.requirementsLeft, audit.notPlannedCount)
  const reviewCount = audit.reviewGroups.length

  return (
    <div className={`${cardSurface} space-y-4 p-5`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-bone">What's left</h2>
        <p className="text-sm font-medium text-mist">
          {headline}
          {reviewCount > 0 && (
            <span className="font-normal text-fog">
              {" "}· {reviewCount} {reviewCount === 1 ? "needs" : "need"} your review
            </span>
          )}
        </p>
      </div>

      {audit.unfinishedCheckable.length > 0 && (
        <ul className="space-y-2.5">
          {audit.unfinishedCheckable.map((group, idx) => {
            if (group.kind === "all") {
              return (
                <li
                  key={`all-${idx}`}
                  className="rounded-lg border border-border bg-muted px-3.5 py-2.5"
                >
                  <p className="mb-1.5 text-xs font-medium text-fog">{group.label}</p>
                  <ul className="space-y-1">
                    {group.remaining.map((course) => (
                      <li
                        key={course.code}
                        className="flex flex-wrap items-center justify-between gap-2 text-sm"
                      >
                        {course.plannedTerm ? (
                          <span className="flex min-h-7 min-w-0 items-center gap-2">
                            <span className="font-mono text-sm font-bold text-gold">{course.code}</span>
                            {course.name && <span className="truncate text-[13px] text-fog">{course.name}</span>}
                          </span>
                        ) : (
                          <Link
                            to={`/app/courses/${encodeURIComponent(course.code)}`}
                            className={`${textLink} inline-flex min-h-7 min-w-0 items-center gap-2`}
                          >
                            <span className="font-mono text-sm font-bold">{course.code}</span>
                            {course.name && <span className="truncate text-[13px] text-fog">{course.name}</span>}
                          </Link>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            course.plannedTerm
                              ? "border border-gold/30 bg-gold/10 text-alert-warn"
                              : "border border-border bg-card text-fog"
                          }`}
                        >
                          {course.plannedTerm ? `Planned in ${course.plannedTerm}` : "Not planned"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </li>
              )
            }

            return (
              <li
                key={`oneOf-${idx}`}
                className="rounded-lg border border-border bg-muted px-3.5 py-2.5"
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-fog">Choose one</p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      group.plannedOption
                        ? "border border-gold/30 bg-gold/10 text-alert-warn"
                        : "border border-border bg-card text-fog"
                    }`}
                  >
                    {group.plannedOption
                      ? `${group.plannedOption.code} planned in ${group.plannedOption.plannedTerm}`
                      : "Not planned"}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                  {group.options.map((opt, optIdx) => (
                    <span key={opt.code} className="inline-flex items-center gap-1.5">
                      {optIdx > 0 && <span className="text-xs text-ash">/</span>}
                      {opt.plannedTerm ? (
                        <span className="inline-flex min-h-7 items-center font-mono text-sm font-bold text-gold">
                          {opt.code}
                        </span>
                      ) : (
                        <Link
                          to={`/app/courses/${encodeURIComponent(opt.code)}`}
                          className={`${textLink} inline-flex min-h-7 items-center font-mono text-sm font-bold`}
                        >
                          {opt.code}
                        </Link>
                      )}
                    </span>
                  ))}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {audit.reviewGroups.length > 0 && (
        <div className="space-y-1.5 border-t border-border pt-3">
          <p className="text-xs font-medium text-fog">Manual check</p>
          <ul className="space-y-1.5">
            {audit.reviewGroups.map((group, idx) => (
              <li
                key={`choose-${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted px-3.5 py-2 text-sm"
              >
                <span className="text-[13px] text-mist">{group.label}</span>
                <span className="rounded-full border border-gold/30 bg-gold/10 px-2 py-0.5 text-[11px] font-medium text-alert-warn">
                  Needs your review
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function GroupCard({ group }: { group: AuditedGroup }) {
  if (group.kind === "choose") {
    return (
      <div className="rounded-lg border border-border bg-muted px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-mist">{group.label}</p>
          <span className="rounded-full border border-gold/30 bg-gold/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-alert-warn">
            Needs your review
          </span>
        </div>
      </div>
    )
  }

  const courses = group.kind === "all" ? group.courses : group.options
  const badgeText = group.complete
    ? "Complete"
    : group.kind === "oneOf" && group.plannedOption
      ? `Planned in ${group.plannedOption.plannedTerm}`
      : group.kind === "all" && group.allRemainingPlanned
        ? "Planned"
        : group.kind === "all"
          ? "All required"
          : "Choose one"

  const badgeTone = group.complete
    ? "border border-green-500/30 bg-green-500/10 text-green-400"
    : (group.kind === "oneOf" && group.plannedOption) ||
        (group.kind === "all" && group.allRemainingPlanned)
      ? "border border-gold/30 bg-gold/10 text-alert-warn"
      : "border border-border bg-muted text-fog"

  return (
    <div className="rounded-lg border border-border bg-muted px-4 py-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-mist">{group.label}</p>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${badgeTone}`}
        >
          {badgeText}
        </span>
      </div>
      <ul className="space-y-1">
        {courses.map((c) => {
          const passed = c.status === "passed"
          const planned = c.status === "planned"
          return (
            <li key={c.code} className="flex items-center gap-2 text-sm">
              <span
                aria-hidden="true"
                className={`inline-flex size-4 flex-shrink-0 items-center justify-center rounded-full ${
                  passed
                    ? "bg-green-500 text-white"
                    : planned
                      ? "border border-gold/60 bg-gold/20"
                      : "border border-border text-ash"
                }`}
              >
                {passed ? <Check size={12} strokeWidth={3} aria-hidden="true" /> : null}
              </span>
              <span className="sr-only">
                {passed ? "Complete" : planned ? `Planned in ${c.plannedTerm}` : "Incomplete"}
              </span>
              {c.status === "unplanned" ? (
                <Link
                  to={`/app/courses/${encodeURIComponent(c.code)}`}
                  className={`${textLink} inline-flex min-h-7 items-center font-mono text-sm font-bold`}
                >
                  {c.code}
                </Link>
              ) : (
                <span className="font-mono text-sm font-bold text-gold">{c.code}</span>
              )}
              <span className="truncate text-[13px] text-fog">{c.name}</span>
              {planned && c.plannedTerm && (
                <span className="ml-auto flex-shrink-0 text-xs text-alert-warn">
                  {c.plannedTerm}
                </span>
              )}
              {!planned && c.credit && (
                <span className="ml-auto flex-shrink-0 text-xs text-ash">{c.credit}</span>
              )}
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-bone">
          {meta?.program || "My Degree"}
        </h1>
        {req && <p className="mt-1 text-sm text-fog">{req.degree}</p>}
      </div>

      {!req || !audit ? (
        <div className={`${cardSurface} p-8 text-center`}>
          <p className="text-sm text-fog">
            Structured requirements for{" "}
            <span className="text-bone">{meta?.program || "your program"}</span> are not
            set up yet.
          </p>
          <p className="mt-2 text-[13px] text-ash">
            You can still plan your terms in the{" "}
            <Link to="/app/planner" className={textLink}>
              planner
            </Link>{" "}
            and track completed courses as usual.
          </p>
        </div>
      ) : (
        <>
          <WhatsLeftCard audit={audit} />

          {/* Graduation progress */}
          <div className={`${cardSurface} space-y-4 p-5`}>
            <h2 className="text-sm font-semibold text-bone">Graduation Requirements</h2>
            <ProgressBar value={audit.mathUnits} max={req.mathUnits} label="Math units" />
            <ProgressBar value={audit.nonMathUnits} max={req.nonMathUnits} label="Non-math units" />
            <ProgressBar
              value={audit.totalUnits}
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
              {audit.groups.map((g, i) => (
                <GroupCard key={i} group={g} />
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
