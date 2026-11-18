import type { TimetableEntry } from "../../lib/schedule/timetable"
import { DAY_LABELS, formatTime, type Section } from "../../lib/catalog/courses"

// "Mon/Wed 12:30pm–1:20pm" — meetings grouped by shared time.
export function fmtMeetings(meetings: { day: number; start: number; end: number }[]): string {
  const groups = new Map<string, number[]>()
  for (const m of meetings) {
    const k = `${m.start}-${m.end}`
    const arr = groups.get(k) ?? []
    arr.push(m.day)
    groups.set(k, arr)
  }
  return [...groups.entries()]
    .map(([k, days]) => {
      const [s, e] = k.split("-").map(Number)
      return `${days.map((d) => DAY_LABELS[d]).join("/")} ${formatTime(s)}–${formatTime(e)}`
    })
    .join(", ")
}

export function sectionToEntry(
  s: Section,
  code: string,
  title: string,
  termCode: string,
  term: string
): TimetableEntry {
  return {
    sectionId: s.id,
    code,
    title,
    type: s.type,
    section: s.section,
    termCode,
    term,
    instructor: s.instructor,
    meetings: s.meetings,
  }
}
