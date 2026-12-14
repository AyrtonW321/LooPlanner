import type { TimetableEntry } from "../../lib/schedule/timetable"
import type { Section } from "../../lib/catalog/courses"
import { cardSurface, primaryButton, textLink } from "../../lib/ui"
import { fmtMeetings } from "./format"

export type SwapState = { entry: TimetableEntry; sections: Section[]; title: string; termCode: string }

/** Alternative sections for one enrolled class; takes over the sidebar while open. */
export default function SwapPanel({
  swap,
  loading,
  feasible,
  onSwap,
  onClose,
}: {
  swap: SwapState
  loading: boolean
  feasible: (s: Section) => boolean
  onSwap: (s: Section) => void
  onClose: () => void
}) {
  return (
    <div className={`${cardSurface} p-5`}>
      <div className="mb-1 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-bone">
          Swap {swap.entry.code} {swap.entry.type}
        </h2>
        <button onClick={onClose} className={`${textLink} min-h-6 px-2 text-xs`}>Close</button>
      </div>
      <p className="mb-3 text-xs text-fog">Pick a section — you make the change in Quest.</p>
      {loading ? (
        <div className="py-6 text-center text-fog">Loading sections…</div>
      ) : swap.sections.length === 0 ? (
        <p className="text-sm text-fog">No other sections available.</p>
      ) : (
        <ul className="space-y-2">
          {swap.sections.map((s) => {
            const enrolled = s.id === swap.entry.sectionId
            const full = s.capacity > 0 && s.enrolled >= s.capacity
            return (
              <li key={s.id} className={`rounded-lg border p-3 ${enrolled ? "border-gold/50 bg-gold/5" : "border-border bg-muted"}`}>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-bone">{s.type} {s.section}</span>
                  {enrolled ? (
                    <span className="text-[11px] text-gold">Enrolled</span>
                  ) : feasible(s) ? (
                    <button onClick={() => onSwap(s)} className={`${primaryButton} px-3 py-1 text-xs`}>Swap</button>
                  ) : (
                    <span className="text-[11px] text-red-400">Conflicts</span>
                  )}
                </div>
                <p className="mt-1 text-xs text-fog">
                  {s.meetings.length ? fmtMeetings(s.meetings) : "Online / no fixed time"}
                </p>
                {s.capacity > 0 && (
                  <p className="mt-0.5 text-[11px] text-ash">
                    {s.enrolled}/{s.capacity} filled{full && <span className="ml-1 text-red-400">· Full</span>}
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
