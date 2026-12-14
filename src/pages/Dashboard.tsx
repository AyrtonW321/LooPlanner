import { useMemo } from "react"
import { Link } from "react-router-dom"
import { useProfileMeta } from "../lib/data/profile"
import { useTimetable } from "../lib/schedule/timetable"
import { ALL_TERM_IDS, termProgressPct } from "../lib/data/degreePlan"
import { useCoopPlan } from "../lib/data/coop"
import { cardSurface, headingSm, primaryButton, textLink } from "../lib/ui"

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return "Good morning"
  if (h < 18) return "Good afternoon"
  return "Good evening"
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`${cardSurface} p-5 ${className}`}>
      {children}
    </div>
  )
}

export default function Dashboard() {
  const { user, meta } = useProfileMeta()
  const { entries } = useTimetable()
  const { slots: coopSlots, selectedSequence } = useCoopPlan()
  const sequenceLabel = selectedSequence?.label ?? "Custom"

  const name = user?.displayName?.split(" ")[0] || user?.email?.split("@")[0] || "there"

  const subtitle = [
    meta?.faculty,
    meta?.program,
    meta?.coop === "yes" ? "Co-op" : meta?.coop === "no" ? "Regular" : null,
    meta?.gradTerm && meta?.gradYear ? `Graduating ${meta.gradTerm} ${meta.gradYear}` : null,
  ].filter(Boolean).join(" · ")

  // Unique courses currently on the timetable.
  const timetableCourses = useMemo(() => {
    const seen = new Map<string, string>()
    for (const entry of entries) if (!seen.has(entry.code)) seen.set(entry.code, entry.title)
    return [...seen.entries()].map(([code, title]) => ({ code, title }))
  }, [entries])

  // Degree progress is driven by the student's current term (index / 8).
  const currentTerm = meta?.currentTerm || ""
  const termIndex = currentTerm ? ALL_TERM_IDS.indexOf(currentTerm) : -1
  const progressPercent = termProgressPct(currentTerm)
  const termsDone = termIndex >= 0 ? termIndex : 0
  const termsLeft = termIndex >= 0 ? ALL_TERM_IDS.length - termIndex : ALL_TERM_IDS.length

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={headingSm}>
            {greeting()}, {name}
          </h1>
          {subtitle && <p className="mt-1 text-sm text-fog">{subtitle}</p>}
        </div>
        <Link to="/app/planner" className={`${primaryButton} px-4 py-2 text-sm`}>
          Open Degree Planner
        </Link>
      </div>

      {/* Degree progress */}
      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-medium text-bone">Degree Progress</h2>
          <span className="text-xs text-fog">{progressPercent}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-700"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <p className="mt-3 text-sm text-fog">
          {currentTerm ? `${currentTerm} now · ` : ""}{termsDone} terms done · {termsLeft} left
        </p>
        {!currentTerm && (
          <p className="mt-3 text-xs text-ash">
            Set your current term in{" "}
            <Link to="/app/profile" className={textLink}>
              your profile
            </Link>{" "}
            to track progress.
          </p>
        )}
        <Link to="/app/planner" className={`${textLink} mt-4 inline-block text-xs`}>
          Plan your terms →
        </Link>
      </Card>

      {/* Co-op sequence strip */}
      {meta?.coop === "yes" && (
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium text-bone">
              Co-op Sequence · {sequenceLabel}
            </h2>
            <Link to="/app/planner/coop" className={`${textLink} text-xs`}>
              Manage
            </Link>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {coopSlots.map((slot) => (
              <span
                key={slot.id}
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                  slot.type === "study"
                    ? "border border-gold/30 bg-gold/10 text-gold"
                    : slot.type === "work"
                    ? "border border-work-term/30 bg-work-term/10 text-sky-900 dark:text-sky-200"
                    : "border border-border bg-muted text-fog"
                }`}
              >
                {slot.label}
              </span>
            ))}
          </div>
        </Card>
      )}

      {/* Timetable */}
      <div className="grid grid-cols-1 gap-4">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-medium text-bone">Your Timetable</h2>
            <Link to="/app/timetable" className={`${textLink} text-xs`}>
              View
            </Link>
          </div>
          {timetableCourses.length === 0 ? (
            <p className="py-4 text-sm text-fog">
              No courses on your timetable yet.{" "}
              <Link to="/app/courses" className={textLink}>
                Browse courses
              </Link>
              .
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {timetableCourses.map((course) => (
                <li key={course.code} className="flex items-center gap-3 py-2.5">
                  <span className="h-2 w-2 flex-shrink-0 rounded-full bg-gold" />
                  <span className="font-mono text-sm font-medium text-bone">{course.code}</span>
                  <span className="truncate text-sm text-fog">{course.title}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

      </div>
    </div>
  )
}
