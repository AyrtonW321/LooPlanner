import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import type { TimetableEntry } from "../../lib/schedule/timetable"
import { groupEntriesByCourse, sectionLabel } from "../../lib/schedule/courseGroups"
import type { SavedSchedule } from "../../lib/schedule/schedules"
import { cardSurface, textLink } from "../../lib/ui"

export function CourseList({
  entries,
  onOpen,
  onRemoveSection,
  onRemoveCourse,
}: {
  entries: TimetableEntry[]
  onOpen: (e: TimetableEntry) => void
  onRemoveSection: (sectionId: string) => void
  onRemoveCourse: (code: string) => void
}) {
  const [expandedCode, setExpandedCode] = useState<string | null>(null)
  const groups = useMemo(() => groupEntriesByCourse(entries), [entries])

  return (
    <div className={`${cardSurface} p-5`}>
      <h2 className="mb-3 text-sm font-semibold text-bone">Your Courses</h2>
      {entries.length === 0 ? (
        <p className="text-sm text-fog">
          Nothing here yet.{" "}
          <Link to="/app/courses" className={textLink}>Browse courses</Link>.
        </p>
      ) : (
        <ul className="space-y-2">
          {groups.map((group) => {
            const expanded = expandedCode === group.code
            return (
              <li key={group.code} className="rounded-lg border border-border bg-muted px-3 py-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedCode((current) => current === group.code ? null : group.code)}
                    aria-expanded={expanded}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="block font-mono text-xs font-medium text-bone">{group.code}</span>
                    <span className="block truncate text-[11px] text-fog">{group.title}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveCourse(group.code)}
                    className="inline-flex size-6 flex-shrink-0 items-center justify-center rounded text-ash transition hover:text-red-400"
                    aria-label={`Remove all ${group.code} sections from ${group.entries[0].term ?? "this term"}`}
                  >✕</button>
                </div>
                {expanded && (
                  <ul className="mt-2 space-y-1 border-t border-border pt-2">
                    {group.entries.map((entry) => (
                      <li key={entry.sectionId} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpen(entry)}
                          className={`${textLink} min-h-6 min-w-0 flex-1 text-left text-xs`}
                        >
                          {sectionLabel(entry)}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveSection(entry.sectionId)}
                          className="inline-flex size-6 flex-shrink-0 items-center justify-center rounded text-ash transition hover:text-red-400"
                          aria-label={`Remove ${sectionLabel(entry)} of ${group.code}`}
                        >✕</button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export function SavedSchedules({
  schedules,
  onLoad,
  onCompare,
  onRemove,
}: {
  schedules: SavedSchedule[]
  onLoad: (s: SavedSchedule) => void
  onCompare: (id: string) => void
  onRemove: (id: string) => void
}) {
  if (schedules.length === 0) return null
  return (
    <div className={`${cardSurface} p-5`}>
      <h2 className="mb-3 text-sm font-semibold text-bone">Saved Schedules</h2>
      <ul className="space-y-2">
        {schedules.map((s) => (
          <li key={s.id} className="flex items-center gap-2 rounded-lg border border-border bg-muted px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-bone">{s.name}</p>
              <p className="text-[10px] text-fog">{s.term} · {s.entries.length} sections</p>
            </div>
            <button onClick={() => onLoad(s)} className={`${textLink} min-h-6 px-1 text-xs`}>Load</button>
            <button onClick={() => onCompare(s.id)} className={`${textLink} min-h-6 px-1 text-xs`}>Compare</button>
            <button onClick={() => onRemove(s.id)} className="inline-flex size-6 flex-shrink-0 items-center justify-center rounded text-xs text-ash hover:text-red-400" aria-label="Delete">✕</button>
          </li>
        ))}
      </ul>
    </div>
  )
}
