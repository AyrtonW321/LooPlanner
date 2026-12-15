export const ALL_SUBJECTS = "ALL"

/**
 * Catalog search state from the URL. `q` is "CS 136" style (what the toolbar
 * search sends); "All subjects" needs its own param so it survives a reload.
 */
export function readCatalogSearch(params: URLSearchParams, subjects: string[]) {
  const q = (params.get("q") ?? "").trim()
  if (params.get("subject") === ALL_SUBJECTS) return { subject: ALL_SUBJECTS, filter: q }

  const match = q.match(/^([A-Za-z]+)\s*(.*)$/)
  const guess = match?.[1].toUpperCase()
  if (guess && subjects.includes(guess)) return { subject: guess, filter: match![2] }

  if (q) return { subject: ALL_SUBJECTS, filter: q }

  const fallback = subjects.includes("CS") ? "CS" : subjects[0] ?? ALL_SUBJECTS
  return { subject: fallback, filter: "" }
}

export function writeCatalogSearch(subject: string, filter: string): Record<string, string> {
  if (subject !== ALL_SUBJECTS) return { q: `${subject} ${filter}`.trim() }
  const q = filter.trim()
  return q ? { subject, q } : { subject }
}

/** Whether a new URL should overwrite the search box; the page's own writes must not. */
export function shouldReadUrl(firstRead: boolean, navigationType: string, state: unknown) {
  const ownWrite = (state as { fromCatalog?: boolean } | null)?.fromCatalog
  return firstRead || navigationType === "POP" || !ownWrite
}
