import { useMemo } from "react"
import { DAY_LABELS } from "../lib/catalog/courses"
import type { TimetableEntry } from "../lib/schedule/timetable"
import { layoutOverlaps } from "../lib/schedule/overlapLayout"
import {
  CALENDAR_HOURS,
  eventVerticalPercent,
  formatHourLabel,
  hourTopPercent,
} from "../lib/schedule/calendarLayout"

// Event colors share the same roles in both themes; CSS controls text contrast.
const PALETTE = Array.from({ length: 6 }, (_, index) => ({
  bg: `color-mix(in srgb, var(--color-cal-${index + 1}) 14%, var(--card))`,
  border: `color-mix(in srgb, var(--color-cal-${index + 1}) 55%, var(--card))`,
  text: `var(--cal-text-${index + 1})`,
}))

type Color = (typeof PALETTE)[number]

type Props = {
  entries: TimetableEntry[]
  /** Section ids to flag as conflicting (rendered red). */
  conflicts?: Set<string>
  /** Smaller layout for side-by-side compare. */
  compact?: boolean
  /** Click a class block (e.g. to swap sections). */
  onEventClick?: (entry: TimetableEntry) => void
  /** Section id to highlight as selected. */
  selectedId?: string
  /** Optional wrapper classes (e.g. flex-1 min-h-0 inside a viewport-fitted card). */
  className?: string
}

export default function WeekCalendar({
  entries,
  conflicts,
  compact = false,
  onEventClick,
  selectedId,
  className = "",
}: Props) {
  const events = useMemo(() => {
    const colorByCode = new Map<string, Color>()
    const out: {
      key: string
      entry: TimetableEntry
      code: string
      type: string
      day: number
      start: number
      end: number
      location: string
      color: Color
      conflict: boolean
    }[] = []
    for (const e of entries) {
      if (!colorByCode.has(e.code)) {
        colorByCode.set(e.code, PALETTE[colorByCode.size % PALETTE.length])
      }
      const color = colorByCode.get(e.code)!
      const conflict = conflicts?.has(e.sectionId) ?? false
      for (const m of e.meetings) {
        out.push({
          key: `${e.sectionId}-${m.day}-${m.start}`,
          entry: e,
          code: e.code,
          type: e.type,
          day: m.day,
          start: m.start,
          end: m.end,
          location: m.location,
          color,
          conflict,
        })
      }
    }
    return out
  }, [entries, conflicts])

  const positionedEvents = useMemo(
    () => layoutOverlaps(events.map((event) => ({ ...event, day: event.day }))),
    [events],
  )

  const labelSize = compact ? "text-[9px]" : "text-[9px] sm:text-[11px]"
  const gridCols = compact
    ? "grid-cols-[26px_repeat(5,minmax(0,1fr))] sm:grid-cols-[32px_repeat(5,minmax(0,1fr))]"
    : "grid-cols-[26px_repeat(5,minmax(0,1fr))] sm:grid-cols-[44px_repeat(5,minmax(0,1fr))]"

  return (
    <div className={`flex h-full min-h-0 flex-col ${className}`}>
      <div className={`mb-1.5 grid shrink-0 ${gridCols}`}>
        <div />
        {DAY_LABELS.map((d) => (
          <div key={d} className="px-0.5 text-center text-[10px] font-medium uppercase tracking-wide text-fog">
            {d}
          </div>
        ))}
      </div>

      <div className="flex min-h-0 flex-1 pb-1 pt-1.5">
        <div className={`grid min-h-0 flex-1 ${gridCols}`}>
          <div className="relative">
            {CALENDAR_HOURS.map((h) => (
              <div
                key={h}
                className="absolute right-1 -translate-y-1/2 whitespace-nowrap text-[9px] leading-none text-ash sm:right-1.5 sm:text-[10px]"
                style={{ top: `${hourTopPercent(h)}%` }}
              >
                {compact ? (
                  formatHourLabel(h, true)
                ) : (
                  <>
                    <span className="sm:hidden">{formatHourLabel(h, true)}</span>
                    <span className="hidden sm:inline">{formatHourLabel(h, false)}</span>
                  </>
                )}
              </div>
            ))}
          </div>

          {DAY_LABELS.map((_, dayIndex) => (
            <div key={dayIndex} className="relative border-b border-l border-border">
              {CALENDAR_HOURS.map((h) => (
                <div
                  key={h}
                  className="pointer-events-none absolute left-0 right-0 border-t border-border"
                  style={{ top: `${hourTopPercent(h)}%` }}
                />
              ))}

              {positionedEvents
                .filter(({ item }) => item.day === dayIndex)
                .map(({ item: e, column, columnCount }) => {
                  const bounds = eventVerticalPercent(e.start, e.end)
                  if (!bounds) return null
                  const selected = selectedId === e.entry.sectionId
                  return (
                    <div
                      key={e.key}
                      onClick={onEventClick ? () => onEventClick(e.entry) : undefined}
                      role={onEventClick ? "button" : undefined}
                      tabIndex={onEventClick ? 0 : undefined}
                      onKeyDown={
                        onEventClick
                          ? (ev) => {
                              if (ev.key === "Enter" || ev.key === " ") {
                                ev.preventDefault()
                                onEventClick(e.entry)
                              }
                            }
                          : undefined
                      }
                      className={`absolute overflow-hidden rounded-md border px-0.5 py-0.5 backdrop-blur-sm sm:px-1 ${
                        onEventClick ? "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70" : ""
                      } ${e.conflict ? "ring-2 ring-red-500/70" : selected ? "ring-2 ring-gold/80" : ""}`}
                      style={{
                        top: `${bounds.topPct}%`,
                        height: `${bounds.heightPct}%`,
                        left: `calc(${(column / columnCount) * 100}% + 1px)`,
                        width: `calc(${100 / columnCount}% - 2px)`,
                        backgroundColor: e.conflict ? "rgba(248,113,113,0.16)" : e.color.bg,
                        borderColor: e.conflict ? "rgba(248,113,113,0.7)" : e.color.border,
                      }}
                      title={`${e.code} · ${e.location}`}
                    >
                      <p
                        className={`font-medium leading-tight ${
                          columnCount > 1
                            ? compact
                              ? "whitespace-normal text-[7.5px] leading-[1.05] tracking-tight sm:text-[8.5px]"
                              : "whitespace-normal text-[7.5px] leading-[1.05] tracking-tight sm:text-[9px] xl:truncate xl:text-[11px] xl:tracking-normal"
                            : `truncate ${labelSize}`
                        }`}
                        style={{ color: e.conflict ? "var(--destructive)" : e.color.text }}
                      >
                        {e.code}
                      </p>
                      {!compact && (
                        <p className={`truncate text-[9px] leading-tight text-fog ${columnCount > 1 ? "hidden xl:block" : "hidden sm:block"}`}>
                          {e.type} · {e.location}
                        </p>
                      )}
                    </div>
                  )
                })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
