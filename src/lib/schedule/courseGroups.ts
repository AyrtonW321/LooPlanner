import type { TimetableEntry } from "./timetable"

export type CourseEntryGroup = {
  code: string
  title: string
  entries: TimetableEntry[]
}

export function groupEntriesByCourse(entries: TimetableEntry[]): CourseEntryGroup[] {
  const groups = new Map<string, CourseEntryGroup>()
  for (const entry of entries) {
    const group = groups.get(entry.code)
    if (group) group.entries.push(entry)
    else groups.set(entry.code, { code: entry.code, title: entry.title, entries: [entry] })
  }
  return [...groups.values()]
}

export function sectionLabel(entry: Pick<TimetableEntry, "type" | "section">): string {
  const section = entry.section.trim()
  const prefix = entry.type.trim()
  const number = section.toUpperCase().startsWith(`${prefix.toUpperCase()} `)
    ? section.slice(prefix.length).trim()
    : section
  return `${entry.type} ${number}`.trim()
}
