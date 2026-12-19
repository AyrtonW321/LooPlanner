import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { useTimetable, type TimetableEntry } from "../lib/schedule/timetable"
import { ALL_TERM_IDS } from "../lib/data/degreePlan"
import { useProfileMeta } from "../lib/data/profile"
import { useSchedules } from "../lib/schedule/schedules"
import {
  findConflicts,
  entriesConflict,
  conflictFreeCombos,
  type ChosenSection,
  type ComboSearchResult,
} from "../lib/schedule/conflicts"
import { buildICS, downloadICS } from "../lib/schedule/ics"
import { getCourseWithSections, getTermInfo } from "../lib/catalog/catalog"
import type { Section } from "../lib/catalog/courses"
import SelectMenu from "../components/SelectMenu"
import WeekCalendar from "../components/WeekCalendar"
import { cardSurface, primaryButton, subtleButton, inputSurface, textLink } from "../lib/ui"
import { sectionToEntry } from "./timetable/format"
import ImportPanel from "./timetable/ImportPanel"
import SuggestionsPanel from "./timetable/SuggestionsPanel"
import SwapPanel, { type SwapState } from "./timetable/SwapPanel"
import { CourseList, SavedSchedules } from "./timetable/SidebarLists"

const termOf = (e: TimetableEntry) => e.term ?? "1A"

/** Opening term: the profile's current term, else the first term that has classes, else 1A. */
function defaultTerm(currentTerm: string | undefined, entries: TimetableEntry[]): string {
  if (currentTerm && ALL_TERM_IDS.includes(currentTerm)) return currentTerm
  const present = new Set(entries.map(termOf))
  return ALL_TERM_IDS.find((t) => present.has(t)) ?? "1A"
}

export default function TimetablePage() {
  const { entries, loading, persist } = useTimetable()
  const { meta } = useProfileMeta()
  const { schedules, save: saveSchedule, remove: removeSchedule } = useSchedules()

  // null until the user picks a term; until then the default follows the loaded profile.
  const [chosenTerm, setTerm] = useState<string | null>(null)
  const term = chosenTerm ?? defaultTerm(meta?.currentTerm, entries)
  const [saveName, setSaveName] = useState("")
  const [showSave, setShowSave] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [compareId, setCompareId] = useState("")
  const [suggesting, setSuggesting] = useState(false)
  const [suggestions, setSuggestions] = useState<ComboSearchResult | null>(null)
  const [suggestTermCode, setSuggestTermCode] = useState("")
  const [swap, setSwap] = useState<SwapState | null>(null)
  const [swapLoading, setSwapLoading] = useState(false)

  const termEntries = useMemo(() => entries.filter((e) => termOf(e) === term), [entries, term])
  const conflicts = useMemo(() => findConflicts(termEntries), [termEntries])
  const courseCodes = useMemo(() => [...new Set(termEntries.map((e) => e.code))], [termEntries])

  const totalHours = useMemo(() => {
    let m = 0
    for (const e of termEntries) for (const mt of e.meetings) m += mt.end - mt.start
    return m / 60
  }, [termEntries])

  const applyToTerm = (list: TimetableEntry[]) => {
    const others = entries.filter((e) => termOf(e) !== term)
    persist([...others, ...list.map((e) => ({ ...e, term }))])
  }
  const removeEntry = (sectionId: string) => persist(entries.filter((e) => termOf(e) !== term || e.sectionId !== sectionId))
  const removeCourse = (code: string) => persist(entries.filter((e) => termOf(e) !== term || e.code !== code))

  const onExport = () => {
    if (termEntries.length === 0) return
    downloadICS(`uw-timetable-${term}.ics`, buildICS(termEntries, `UW ${term}`))
  }

  const onSave = () => {
    saveSchedule(saveName, term, termEntries)
    setSaveName("")
    setShowSave(false)
  }

  // Imported sections replace same-id sections in this term; other terms untouched.
  const confirmImport = (imported: TimetableEntry[]) => {
    const others = entries.filter((e) => termOf(e) !== term)
    const map = new Map(termEntries.map((e) => [e.sectionId, e]))
    for (const e of imported) map.set(e.sectionId, { ...e, term })
    persist([...others, ...map.values()])
    setShowImport(false)
  }

  const onSuggest = async () => {
    setSuggesting(true)
    setSuggestions(null)
    try {
      const t = await getTermInfo()
      setSuggestTermCode(t.termCode)
      const opts = []
      for (const code of courseCodes) {
        const course = await getCourseWithSections(t.termCode, code)
        if (course && course.sections.length) {
          opts.push({ code: course.code, title: course.name, sections: course.sections })
        }
      }
      setSuggestions(conflictFreeCombos(opts, 3))
    } finally {
      setSuggesting(false)
    }
  }
  const applySuggestion = (combo: ChosenSection[]) => {
    applyToTerm(combo.map((c) => sectionToEntry(c.section, c.code, c.title, suggestTermCode, term)))
    setSuggestions(null)
  }

  const openSwap = async (entry: TimetableEntry) => {
    setSwapLoading(true)
    setSwap(null)
    try {
      const t = await getTermInfo()
      const course = await getCourseWithSections(t.termCode, entry.code)
      const sections = (course?.sections ?? []).filter((s) => s.type === entry.type)
      setSwap({ entry, sections, title: course?.name ?? entry.title, termCode: t.termCode })
    } finally {
      setSwapLoading(false)
    }
  }
  const swapCandidate = (s: Section, sw: SwapState) => sectionToEntry(s, sw.entry.code, sw.title, sw.termCode, term)
  const swapFeasible = (s: Section) => {
    if (!swap) return false
    const cand = swapCandidate(s, swap)
    return !termEntries.some((o) => o.sectionId !== swap.entry.sectionId && entriesConflict(cand, o))
  }
  const applySwap = (s: Section) => {
    if (!swap) return
    persist([...entries.filter((e) => e.sectionId !== swap.entry.sectionId), swapCandidate(s, swap)])
    setSwap(null)
  }

  const compareSchedule = schedules.find((s) => s.id === compareId)
  const hasExpandedPanel = showImport || showSave || Boolean(suggestions)

  if (loading) {
    return (
      <div className="flex justify-center py-20 text-fog">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-gold" />
      </div>
    )
  }

  return (
    <div className={`timetable-viewport flex flex-col gap-4 ${hasExpandedPanel ? "lg:min-h-[calc(100dvh-116px)]" : "lg:h-[calc(100dvh-116px)]"}`}>
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-bone">Your Timetable</h1>
          <p className="mt-1 text-sm text-fog">
            {totalHours > 0 ? `${totalHours.toFixed(1)} hours of class in ${term}` : `No courses in ${term}`}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-20">
            <SelectMenu label="Term" value={term} options={[...ALL_TERM_IDS]} onChange={setTerm} />
          </div>
          <button onClick={() => setShowImport((v) => !v)} className={`${subtleButton} px-2.5 py-2 text-xs font-medium sm:px-3 sm:py-2.5 sm:text-sm`}>
            Import
          </button>
          <button onClick={onExport} disabled={termEntries.length === 0} className={`${subtleButton} px-2.5 py-2 text-xs font-medium sm:px-3 sm:py-2.5 sm:text-sm`}>
            Export .ics
          </button>
          <button onClick={() => setShowSave((v) => !v)} disabled={termEntries.length === 0} className={`${subtleButton} px-2.5 py-2 text-xs font-medium sm:px-3 sm:py-2.5 sm:text-sm`}>
            Save
          </button>
          <button onClick={onSuggest} disabled={courseCodes.length === 0 || suggesting} className={`${subtleButton} px-2.5 py-2 text-xs font-medium sm:px-3 sm:py-2.5 sm:text-sm`}>
            {suggesting ? "Finding…" : "Suggest fix"}
          </button>
          <Link to="/app/courses" className={`${primaryButton} px-3.5 py-2 text-xs sm:px-4 sm:py-2.5 sm:text-sm`}>+ Add</Link>
        </div>
      </div>

      {/* Kept mounted while hidden so pasted text survives toggling the panel. */}
      <div hidden={!showImport} className="shrink-0">
        <ImportPanel term={term} onConfirm={confirmImport} />
      </div>

      {showSave && (
        <div className={`${cardSurface} flex shrink-0 flex-wrap items-center gap-2 p-3`}>
          <input
            aria-label={`Name this ${term} schedule`}
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            placeholder={`Name this ${term} schedule`}
            className={`${inputSurface} min-w-[200px] flex-1`}
          />
          <button onClick={onSave} className={`${primaryButton} px-4 py-2 text-sm`}>Save snapshot</button>
        </div>
      )}

      {conflicts.pairs.length > 0 && (
        <div role="status" aria-live="polite" className="shrink-0 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
          <p className="font-semibold">{conflicts.pairs.length} time conflict{conflicts.pairs.length === 1 ? "" : "s"}</p>
          <ul className="mt-1 space-y-0.5 text-xs text-red-300/90">
            {conflicts.pairs.map((p, i) => (
              <li key={i}>{p.a.code} {p.a.section} overlaps {p.b.code} {p.b.section}</li>
            ))}
          </ul>
        </div>
      )}

      {suggestions && (
        <div className="shrink-0">
          <SuggestionsPanel suggestions={suggestions} onApply={applySuggestion} onDismiss={() => setSuggestions(null)} />
        </div>
      )}

      {compareSchedule ? (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
          <div className={`${cardSurface} flex h-[min(60dvh,480px)] min-h-[360px] flex-col p-3 sm:p-4 lg:h-full lg:min-h-[420px]`}>
            <p className="mb-1.5 shrink-0 text-sm font-semibold text-bone">Current — {term}</p>
            <WeekCalendar entries={termEntries} conflicts={conflicts.sectionIds} compact className="min-h-0 flex-1" />
          </div>
          <div className={`${cardSurface} flex h-[min(60dvh,480px)] min-h-[360px] flex-col p-3 sm:p-4 lg:h-full lg:min-h-[420px]`}>
            <div className="mb-1.5 flex shrink-0 items-center justify-between">
              <p className="text-sm font-semibold text-bone">{compareSchedule.name}</p>
              <button onClick={() => setCompareId("")} className={`${textLink} min-h-6 px-2 text-xs`}>Close</button>
            </div>
            <WeekCalendar entries={compareSchedule.entries} compact className="min-h-0 flex-1" />
          </div>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_232px] lg:gap-4 xl:grid-cols-[minmax(0,1fr)_280px] xl:gap-6">
          <div className={`${cardSurface} flex h-[min(64dvh,500px)] min-h-[380px] flex-col p-2.5 sm:p-4 lg:h-full lg:min-h-[440px]`}>
            <p className="mb-1.5 shrink-0 text-[11px] text-ash">Click a class to swap sections.</p>
            <WeekCalendar
              entries={termEntries}
              conflicts={conflicts.sectionIds}
              onEventClick={openSwap}
              selectedId={swap?.entry.sectionId}
              className="min-h-0 flex-1"
            />
          </div>

          <div className="space-y-4 lg:min-h-0 lg:overflow-y-auto lg:pb-20">
            {swap ? (
              <SwapPanel swap={swap} loading={swapLoading} feasible={swapFeasible} onSwap={applySwap} onClose={() => setSwap(null)} />
            ) : (
              <CourseList entries={termEntries} onOpen={openSwap} onRemoveSection={removeEntry} onRemoveCourse={removeCourse} />
            )}
            <SavedSchedules
              schedules={schedules}
              onLoad={(s) => applyToTerm(s.entries)}
              onCompare={setCompareId}
              onRemove={removeSchedule}
            />
          </div>
        </div>
      )}
    </div>
  )
}
