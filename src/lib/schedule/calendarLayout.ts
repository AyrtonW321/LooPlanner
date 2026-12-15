export const CALENDAR_START = 8 * 60 // 8:00am
export const CALENDAR_END = 22 * 60 // 10:00pm so the 9pm row and its last hour are visible
export const CALENDAR_SPAN = CALENDAR_END - CALENDAR_START
export const CALENDAR_HOURS = Array.from(
  { length: (CALENDAR_END - CALENDAR_START) / 60 },
  (_, index) => CALENDAR_START / 60 + index,
)

/** Vertical offset percentage for an hour gridline within the calendar day span. */
export function hourTopPercent(hour: number): number {
  return ((hour * 60 - CALENDAR_START) / CALENDAR_SPAN) * 100
}

/** Vertical percentage bounds for a meeting interval, clamped to the visible day span. */
export function eventVerticalPercent(
  start: number,
  end: number,
): { topPct: number; heightPct: number } | null {
  const clampedStart = Math.max(CALENDAR_START, Math.min(CALENDAR_END, start))
  const clampedEnd = Math.max(CALENDAR_START, Math.min(CALENDAR_END, end))
  if (clampedEnd <= clampedStart) return null
  return {
    topPct: ((clampedStart - CALENDAR_START) / CALENDAR_SPAN) * 100,
    heightPct: ((clampedEnd - clampedStart) / CALENDAR_SPAN) * 100,
  }
}

/** Hour axis label: full ("8:00am", "9:00pm") or short ("8a", "9p") for narrow widths. */
export function formatHourLabel(hour: number, compact = false): string {
  const period = hour >= 12 ? (compact ? "p" : "pm") : compact ? "a" : "am"
  const h12 = hour % 12 === 0 ? 12 : hour % 12
  return compact ? `${h12}${period}` : `${h12}:00${period}`
}
