import { useCallback, useEffect, useState } from "react"
import { getTermInfo, listAllCourses } from "../catalog/catalog"
import { PREREQS, getLeadsTo as handLeadsTo, type PrereqClause } from "./requirements"
import { buildPrereqIndex, type PrereqIndex } from "./prereqIndex"

/** Hand-curated prerequisites are already normalized to route clauses. */
function handClauses(code: string): PrereqClause[] {
  return PREREQS[code] ?? []
}

// Built once per term from the whole catalog, then reused across pages.
let cache: { term: string; index: PrereqIndex } | null = null

/**
 * Resolves prerequisites and "leads to" edges for any course by parsing the
 * whole-term catalog's free-text requirements. Hand-curated PREREQS are only a
 * fallback for courses the catalog gives no rule for. Until the index is ready
 * the hand maps are used.
 */
export function usePrereqIndex() {
  const [index, setIndex] = useState<PrereqIndex | null>(cache?.index ?? null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (cache) {
      setIndex(cache.index)
      return
    }
    let alive = true
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let retried = false

    const load = () => {
      getTermInfo()
        .then((t) => listAllCourses(t.termCode).then((courses) => ({ t, courses })))
        .then(({ t, courses }) => {
          const idx = buildPrereqIndex(courses)
          cache = { term: t.termCode, index: idx }
          if (alive) {
            setIndex(idx)
            setFailed(false)
          }
        })
        .catch(() => {
          // A transient network blip shouldn't disable the parsed index for the whole
          // session — retry once before marking the index failed.
          if (alive && !retried) {
            retried = true
            retryTimer = setTimeout(load, 3000)
          } else if (alive) {
            setFailed(true)
          }
        })
    }
    load()

    return () => {
      alive = false
      clearTimeout(retryTimer)
    }
  }, [])

  const resolve = useCallback(
    (code: string): PrereqClause[] => index?.prereqs.get(code) ?? handClauses(code),
    [index]
  )
  const leadsTo = useCallback(
    (code: string): string[] => index?.leadsTo.get(code) ?? handLeadsTo(code),
    [index]
  )

  return { ready: !!index, failed, resolve, leadsTo }
}
