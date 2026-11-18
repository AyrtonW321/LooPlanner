import { Link } from "react-router-dom"
import type { TimetableEntry } from "../../lib/schedule/timetable"
import type { SavedSchedule } from "../../lib/schedule/schedules"
import type { FlowRating } from "../../lib/catalog/uwflow"
import { cardSurface } from "../../lib/ui"
import { fmtMeetings } from "./format"

export function CourseList({
  entries,
  ratings,
  onOpen,
  onRemove,
}: {
  entries: TimetableEntry[]
  ratings: Map<string, FlowRating | null>
  onOpen: (e: TimetableEntry) => void
  onRemove: (sectionId: string) => void
}) {
  return (
    <div className={`${cardSurface} p-5`}>
      <h2 className="mb-3 text-sm font-semibold text-bone">Your Courses</h2>
      {entries.length === 0 ? (
        <p className="text-sm text-fog">
          Nothing here yet.{" "}
          <Link to="/app/courses" className="text-gold hover:text-gold/80">Browse courses</Link>.
        </p>
      ) : (
        <ul className="space-y-2">
          {entries.map((e) => {
            const r = ratings.get(e.code)
            return (
              <li key={e.sectionId} className="rounded-lg border border-border bg-muted px-3 py-2">
                <div className="flex items-center gap-2">
                  <button onClick={() => onOpen(e)} className="min-w-0 flex-1 text-left">
                    <p className="font-mono text-xs font-medium text-bone">
                      {e.code} <span className="text-fog">{e.type} {e.section}</span>
                    </p>
                    <p className="truncate text-[11px] text-fog">{e.title}</p>
                  </button>
                  <button onClick={() => onRemove(e.sectionId)} className="flex-shrink-0 text-xs text-ash transition hover:text-red-400" aria-label={`Remove ${e.code}`}>✕</button>
                </div>
                <p className="mt-1 text-[11px] text-fog">
                  {e.meetings.length ? fmtMeetings(e.meetings) : "Online"}
                  {e.meetings[0]?.location ? ` · ${e.meetings[0].location}` : ""}
                </p>
                {r && r.filled > 0 && (
                  <p className="mt-0.5 text-[11px] text-green-400/80">
                    👍 {Math.round((r.liked ?? 0) * 100)}% liked · {r.filled} ratings
                  </p>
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
            <button onClick={() => onLoad(s)} className="text-[11px] text-gold hover:text-gold/80">Load</button>
            <button onClick={() => onCompare(s.id)} className="text-[11px] text-fog hover:text-bone">Compare</button>
            <button onClick={() => onRemove(s.id)} className="text-xs text-ash hover:text-red-400" aria-label="Delete">✕</button>
          </li>
        ))}
      </ul>
    </div>
  )
}
