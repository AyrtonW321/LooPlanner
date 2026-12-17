import { useEffect, useState } from "react"
import type { CoopSlot } from "../data/coopSequences"
import type { GradTerm } from "../data/profile"
import { cacheGet, cacheSet, WEEK } from "./cache"
import { getTermInfo, USE_API } from "./catalog"
import { getCoursesByTerm, getTerms, type UwCourse, type UwTerm } from "./uwapi"

export type Season = "Fall" | "Winter" | "Spring"

/** Canonical display order for course offering seasons. */
export const SEASON_ORDER: readonly Season[] = ["Fall", "Winter", "Spring"]

/** Chronological 4-month calendar cycle at Waterloo. */
const CALENDAR_CYCLE: readonly Season[] = ["Winter", "Spring", "Fall"]

/** Compact map from course code ("CS 245") to the seasons it was last seen in. */
export type OfferedSeasonsMap = Record<string, Season[]>

export type SeasonWarning = {
  id: string
  kind: "season-mismatch"
  term: string
  code: string
  termSeason: Season
  usualSeasons: Season[]
  title: string
  detail: string
}

const CACHE_KEY = "offered:v1"

/** Deterministic offerings for the bundled mock catalog when no UW proxy URL is configured. */
export const MOCK_OFFERED_SEASONS: OfferedSeasonsMap = {
  "CS 136": ["Winter", "Spring"],
  "CS 136L": ["Winter", "Spring"],
  "CS 245": ["Fall", "Winter"],
  "CS 246": ["Fall", "Winter", "Spring"],
  "MATH 237": ["Fall", "Winter", "Spring"],
  "MATH 239": ["Fall", "Winter"],
  "STAT 230": ["Fall", "Winter", "Spring"],
  "CO 250": ["Fall", "Winter"],
  "AMATH 250": ["Fall", "Winter"],
  "ENGL 109": ["Fall", "Winter", "Spring"],
}

/** Extract the UW calendar season from a term's 4-digit code or display name. */
export function seasonFromTerm(term: Pick<UwTerm, "termCode" | "name">): Season | null {
  const code = term.termCode?.trim() ?? ""
  if (/^\d{4}$/.test(code)) {
    const last = code[3]
    if (last === "1") return "Winter"
    if (last === "5") return "Spring"
    if (last === "9") return "Fall"
  }
  const match = term.name?.match(/\b(Fall|Winter|Spring)\b/i)
  if (!match) return null
  const word = match[1].toLowerCase()
  if (word === "fall") return "Fall"
  if (word === "winter") return "Winter"
  if (word === "spring") return "Spring"
  return null
}

function numericTermCode(termCode: string): number {
  const n = Number(termCode)
  return Number.isFinite(n) ? n : -1
}

/**
 * Pick the most recent term for each season (one Fall, one Winter, one Spring).
 * Prefers terms at or before `currentTermCode` so future unpublished terms are
 * skipped when recent completed/current terms exist.
 */
export function pickLatestThreeTerms(
  terms: UwTerm[],
  currentTermCode?: string
): { season: Season; termCode: string }[] {
  const sorted = [...terms]
    .filter((t) => Boolean(t.termCode) && seasonFromTerm(t) !== null)
    .sort((a, b) => numericTermCode(b.termCode) - numericTermCode(a.termCode))

  const curNum = currentTermCode && /^\d{4}$/.test(currentTermCode) ? Number(currentTermCode) : null
  const primary = curNum !== null ? sorted.filter((t) => numericTermCode(t.termCode) <= curNum) : sorted
  const secondary = curNum !== null ? sorted.filter((t) => numericTermCode(t.termCode) > curNum) : []

  const picked = new Map<Season, string>()
  for (const list of [primary, secondary]) {
    for (const t of list) {
      const season = seasonFromTerm(t)
      if (!season || picked.has(season)) continue
      picked.set(season, t.termCode)
      if (picked.size === 3) break
    }
    if (picked.size === 3) break
  }

  return SEASON_ORDER.flatMap((season) => {
    const termCode = picked.get(season)
    return termCode ? [{ season, termCode }] : []
  })
}

/** Reduce per-season course lists into a compact `code -> Season[]` map. */
export function reduceOfferedSeasons(
  batches: { season: Season; courses: Pick<UwCourse, "subjectCode" | "catalogNumber">[] }[]
): OfferedSeasonsMap {
  const sets = new Map<string, Set<Season>>()
  for (const { season, courses } of batches) {
    for (const c of courses) {
      const subject = c.subjectCode?.trim()
      const catalog = c.catalogNumber?.trim()
      if (!subject || !catalog) continue
      const code = `${subject} ${catalog}`
      let set = sets.get(code)
      if (!set) {
        set = new Set<Season>()
        sets.set(code, set)
      }
      set.add(season)
    }
  }

  const out: OfferedSeasonsMap = {}
  for (const [code, set] of sets) {
    out[code] = SEASON_ORDER.filter((s) => set.has(s))
  }
  return out
}

/**
 * Derive each study term's calendar season ("Fall" | "Winter" | "Spring") from
 * the student's active co-op slot list and graduation term.
 *
 * Every slot in a co-op sequence represents one 4-month calendar term, so we
 * anchor the final study slot to `gradTerm` and step through the 3-season cycle.
 * When a sequence has only study slots (such as the "Regular" template, which
 * omits Off terms) or `gradTerm` is missing, seasons cannot be determined
 * without guessing, so an empty map is returned.
 */
export function deriveTermSeasons(
  slots: CoopSlot[],
  gradTerm: GradTerm | "" | undefined
): Record<string, Season> {
  if (!gradTerm || !CALENDAR_CYCLE.includes(gradTerm) || slots.length === 0) return {}

  // Sequences with no work or off slots (e.g. Regular: S S S S S S S S) do not
  // encode off-terms, so we cannot reliably derive calendar seasons without guessing.
  const hasCalendarSpacing = slots.some((s) => s.type === "work" || s.type === "off")
  if (!hasCalendarSpacing) return {}

  let lastStudyIdx = -1
  for (let i = slots.length - 1; i >= 0; i--) {
    if (slots[i].type === "study") {
      lastStudyIdx = i
      break
    }
  }
  if (lastStudyIdx < 0) return {}

  const gradIdx = CALENDAR_CYCLE.indexOf(gradTerm)
  const out: Record<string, Season> = {}
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i]
    if (slot.type !== "study") continue
    const offset = i - lastStudyIdx
    const seasonIdx = ((gradIdx + offset) % 3 + 3) % 3
    out[slot.label] = CALENDAR_CYCLE[seasonIdx]
  }
  return out
}

/** Format a course's usual seasons in canonical order, or null if unknown. */
export function formatUsuallyOffered(seasons: Season[] | undefined): string | null {
  if (!seasons || seasons.length === 0) return null
  const ordered = SEASON_ORDER.filter((s) => seasons.includes(s))
  return ordered.length > 0 ? ordered.join(", ") : null
}

/**
 * Return a calm warning when a course is planned in a season outside the
 * seasons it was last seen offered in. Returns null if the term's season or
 * the course's usual offerings are unknown.
 */
export function checkCourseSeasonMismatch({
  code,
  term,
  termSeason,
  offered,
}: {
  code: string
  term: string
  termSeason: Season | undefined
  offered: OfferedSeasonsMap
}): SeasonWarning | null {
  if (!termSeason) return null
  const usual = offered[code]
  if (!usual || usual.length === 0) return null
  const ordered = SEASON_ORDER.filter((s) => usual.includes(s))
  if (ordered.length === 0 || ordered.includes(termSeason)) return null
  const list = ordered.join(", ")
  return {
    id: `season-${term}-${code}`,
    kind: "season-mismatch",
    term,
    code,
    termSeason,
    usualSeasons: ordered,
    title: `${code} usually offered in ${list}`,
    detail: `${term} is ${termSeason} — ${code} was last seen in ${list}.`,
  }
}

/** Compute all season mismatch warnings for a single non-completed study term. */
export function computeTermSeasonWarnings({
  term,
  codes,
  termSeason,
  offered,
}: {
  term: string
  codes: string[]
  termSeason: Season | undefined
  offered: OfferedSeasonsMap
}): SeasonWarning[] {
  if (!termSeason) return []
  const warnings: SeasonWarning[] = []
  for (const code of codes) {
    const w = checkCourseSeasonMismatch({ code, term, termSeason, offered })
    if (w) warnings.push(w)
  }
  return warnings
}

// --- Client cache + thin React hook ---

let memCache: OfferedSeasonsMap | null = null
let inflight: Promise<OfferedSeasonsMap> | null = null

function readSyncCache(): OfferedSeasonsMap | null {
  if (!USE_API) return MOCK_OFFERED_SEASONS
  if (memCache) return memCache
  const persisted = cacheGet<OfferedSeasonsMap>(CACHE_KEY, WEEK)
  if (persisted) {
    memCache = persisted
    return persisted
  }
  return null
}

/**
 * Fetch the last three terms (one Fall, one Winter, one Spring), reduce them
 * to `code -> Season[]`, and cache the compact map for one week.
 */
export async function loadOfferedSeasons(): Promise<OfferedSeasonsMap> {
  const existing = readSyncCache()
  if (existing) return existing
  if (inflight) return inflight

  inflight = (async () => {
    try {
      const [terms, current] = await Promise.all([
        getTerms(),
        getTermInfo().catch(() => null),
      ])
      const picked = pickLatestThreeTerms(terms, current?.termCode)
      if (picked.length === 0) return {}

      const results = await Promise.allSettled(
        picked.map(async ({ season, termCode }) => ({
          season,
          courses: await getCoursesByTerm(termCode),
        }))
      )

      const batches: { season: Season; courses: UwCourse[] }[] = []
      let allSucceeded = true
      for (const r of results) {
        if (r.status === "fulfilled") batches.push(r.value)
        else allSucceeded = false
      }

      if (!allSucceeded || batches.length === 0) return {}

      const map = reduceOfferedSeasons(batches)
      memCache = map
      cacheSet(CACHE_KEY, map)
      return map
    } catch {
      return {}
    } finally {
      inflight = null
    }
  })()

  return inflight
}

/** Thin React hook exposing the cached `code -> Season[]` offering map. */
export function useOfferedSeasons(): OfferedSeasonsMap {
  const [offered, setOffered] = useState<OfferedSeasonsMap>(() => readSyncCache() ?? {})

  useEffect(() => {
    if (readSyncCache()) return
    let active = true
    loadOfferedSeasons().then((map) => {
      if (active && Object.keys(map).length > 0) setOffered(map)
    })
    return () => {
      active = false
    }
  }, [])

  return offered
}
