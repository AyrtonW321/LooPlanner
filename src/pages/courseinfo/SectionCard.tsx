import { DAY_LABELS, formatTime, type Course, type Section } from "../../lib/catalog/courses"
import { cardSurface, primaryButton, subtleButton } from "../../lib/ui"
import type { useTimetable } from "../../lib/schedule/timetable"

type Props = {
  course: Course
  section: Section
  added: boolean
  termCode: string
  planTerm: string
  onAdd: ReturnType<typeof useTimetable>["add"]
  onRemove: (id: string) => void
}

export default function SectionCard({ course, section: s, added, termCode, planTerm, onAdd, onRemove }: Props) {
  const full = s.capacity > 0 && s.enrolled >= s.capacity
  return (
    <div className={`${cardSurface} p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-md border border-gold/20 bg-gold/10 px-2 py-0.5 text-xs font-medium text-gold">
              {s.type}
            </span>
            <span className="text-sm font-medium text-bone">{s.section}</span>
          </div>
          <p className="mt-1 text-xs text-fog">{s.instructor}</p>

          <div className="mt-3 space-y-1">
            {s.meetings.length === 0 && <p className="text-sm text-ash">Online / no fixed meeting time</p>}
            {s.meetings.map((m, i) => (
              <div key={i} className="flex items-center gap-2 text-sm text-mist">
                <span className="w-9 font-medium text-fog">{DAY_LABELS[m.day]}</span>
                <span>
                  {formatTime(m.start)} – {formatTime(m.end)}
                </span>
                <span className="text-ash">·</span>
                <span className="text-fog">{m.location}</span>
              </div>
            ))}
          </div>

          {s.capacity > 0 && (
            <p className="mt-3 text-xs text-ash">
              {s.enrolled}/{s.capacity} enrolled
              {full && <span className="ml-2 text-red-400">Full</span>}
            </p>
          )}
        </div>

        {added ? (
          <button onClick={() => onRemove(s.id)} className={`${subtleButton} px-4 py-2 text-sm font-medium`}>
            Remove
          </button>
        ) : (
          <button
            onClick={() =>
              onAdd({
                sectionId: s.id,
                code: course.code,
                title: course.name,
                type: s.type,
                section: s.section,
                termCode,
                term: planTerm,
                instructor: s.instructor,
                meetings: s.meetings,
              })
            }
            className={`${primaryButton} px-4 py-2 text-sm`}
          >
            Add to timetable
          </button>
        )}
      </div>
    </div>
  )
}
