import { useState } from "react"
import type { TimetableEntry } from "../../lib/schedule/timetable"
import { getCourseWithSections, getTermInfo } from "../../lib/catalog/catalog"
import { parseQuestSchedule, matchSections, type ParsedMeeting } from "../../lib/schedule/questImport"
import { cardSurface, inputSurface, primaryButton, subtleButton } from "../../lib/ui"
import { fmtMeetings, sectionToEntry } from "./format"

/** Paste-from-Quest import: parse, match against the live catalog, then merge into the term. */
export default function ImportPanel({
  term,
  onConfirm,
}: {
  term: string
  onConfirm: (imported: TimetableEntry[]) => void
}) {
  const [importText, setImportText] = useState("")
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<TimetableEntry[] | null>(null)

  const runImport = async () => {
    setImporting(true)
    setImportResult(null)
    try {
      const parsed = parseQuestSchedule(importText)
      const byCode = new Map<string, ParsedMeeting[]>()
      for (const p of parsed) {
        const a = byCode.get(p.code) ?? []
        a.push(p)
        byCode.set(p.code, a)
      }
      const t = await getTermInfo()
      const built: TimetableEntry[] = []
      for (const [code, meetings] of byCode) {
        const course = await getCourseWithSections(t.termCode, code)
        const matched = course ? matchSections(course.sections, meetings) : []
        if (matched.length) {
          for (const s of matched) built.push(sectionToEntry(s, code, course!.name, t.termCode, term))
        } else {
          // Fallback: render exactly what was pasted.
          built.push({
            sectionId: `quest-${code}`,
            code,
            title: course?.name ?? code,
            type: "LEC",
            section: "—",
            termCode: t.termCode,
            term,
            instructor: "",
            meetings: meetings.map((m) => ({ day: m.day, start: m.start, end: m.end, location: "UW" })),
          })
        }
      }
      setImportResult(built)
    } finally {
      setImporting(false)
    }
  }

  const confirmImport = () => {
    if (!importResult) return
    onConfirm(importResult)
    setImportResult(null)
    setImportText("")
  }

  return (
    <div className={`${cardSurface} space-y-3 p-5`}>
      <div>
        <h2 className="text-sm font-semibold text-bone">Import from Quest</h2>
        <p className="mt-1 text-xs text-fog">
          In Quest open <span className="text-mist">Class Schedule</span>, select all (Ctrl+A) and copy
          (Ctrl+C), then paste below. We'll match your sections to the live catalog.
        </p>
      </div>
      <textarea
        aria-label="Pasted Quest class schedule"
        value={importText}
        onChange={(e) => setImportText(e.target.value)}
        rows={5}
        placeholder="Paste your Quest class schedule here…"
        className={`${inputSurface} font-mono`}
      />
      <div className="flex gap-2">
        <button onClick={runImport} disabled={!importText.trim() || importing} className={`${subtleButton} px-4 py-2 text-sm font-medium`}>
          {importing ? "Matching…" : "Match courses"}
        </button>
        {importResult && importResult.length > 0 && (
          <button onClick={confirmImport} className={`${primaryButton} px-4 py-2 text-sm`}>
            Add {importResult.length} section{importResult.length === 1 ? "" : "s"} to {term}
          </button>
        )}
      </div>
      {importResult && (
        <div className="rounded-lg border border-border bg-muted p-3">
          {importResult.length === 0 ? (
            <p className="text-sm text-fog">No classes detected. Make sure you copied the schedule table.</p>
          ) : (
            <ul className="space-y-1">
              {importResult.map((e) => (
                <li key={e.sectionId} className="flex items-center gap-2 text-xs">
                  <span className="font-mono font-medium text-gold">{e.code}</span>
                  <span className="text-fog">{e.type} {e.section}</span>
                  <span className="truncate text-ash">{fmtMeetings(e.meetings)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
