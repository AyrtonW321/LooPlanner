import { useEffect, useMemo, useState } from "react"
import { Link, useLocation, useNavigationType, useSearchParams } from "react-router-dom"
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Grid2X2, List } from "lucide-react"
import Combobox from "../components/Combobox"
import {
  getTermInfo,
  listAllCourses,
  listCoursesBySubject,
  listSubjects,
  USE_API,
} from "../lib/catalog/catalog"
import type { Course } from "../lib/catalog/courses"
import { ALL_SUBJECTS, readCatalogSearch, shouldReadUrl, writeCatalogSearch } from "../lib/catalog/catalogSearch"
import { sortCourses, type CourseSortKey, type SortDirection } from "../lib/catalog/courseSort"
import { useTimetable } from "../lib/schedule/timetable"
import { useCourseRatings, type FlowRating } from "../lib/catalog/uwflow"
import { RatingBadges } from "../components/CourseRating"
import SampleDataBanner from "../components/SampleDataBanner"
import { cardSurface, headingSm, inputSurface, textLink } from "../lib/ui"

const PAGE_SIZE = 60
const NO_RATINGS = new Map<string, FlowRating | null>()
const SORT_OPTIONS: { value: CourseSortKey; label: string }[] = [
  { value: "code", label: "Course code" },
  { value: "name", label: "Name" },
  { value: "liked", label: "Liked" },
  { value: "useful", label: "Useful" },
  { value: "easy", label: "Easy" },
  { value: "ratings", label: "Number of ratings" },
]

function ratingText(value: number | null | undefined) {
  return value == null ? "—" : `${Math.round(value * 100)}%`
}

function metric(rating: FlowRating | null | undefined, key: "liked" | "useful" | "easy") {
  return rating && rating.filled > 0 ? rating[key] : null
}

function ratingCount(rating: FlowRating | null | undefined) {
  return rating && rating.filled > 0 ? String(rating.filled) : "—"
}

export default function CoursesPage() {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigationType = useNavigationType()

  const [term, setTerm] = useState<{ termCode: string; name: string } | null>(null)
  const [subjects, setSubjects] = useState<{ code: string; name: string }[]>([])
  const [subject, setSubject] = useState("CS")
  const [filter, setFilter] = useState("")
  const [courses, setCourses] = useState<Course[]>([])
  const [coursesFor, setCoursesFor] = useState<{ key: string; error: string | null } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sortKey, setSortKey] = useState<CourseSortKey>("code")
  const [direction, setDirection] = useState<SortDirection>("asc")
  const [page, setPage] = useState(1)
  const [listView, setListView] = useState(() => {
    try {
      return localStorage.getItem("course-catalog-view") === "list"
    } catch {
      return false
    }
  })

  // Re-read the URL on arrival and when something else navigates here (toolbar
  // search, back button). The page's own writes are tagged so typing isn't undone.
  const [seededKey, setSeededKey] = useState<string | null>(null)
  if (subjects.length > 0 && location.key !== seededKey) {
    setSeededKey(location.key)
    if (shouldReadUrl(seededKey === null, navigationType, location.state)) {
      const next = readCatalogSearch(params, subjects.map((item) => item.code))
      setSubject(next.subject)
      setFilter(next.filter)
      setPage(1)
    }
  }

  const coursesKey = term && subject ? `${term.termCode}:${subject}` : ""
  const loading = !!coursesKey && coursesFor?.key !== coursesKey
  const courseError = coursesFor?.key === coursesKey ? coursesFor.error : null
  const { entries } = useTimetable()
  const addedCodes = useMemo(() => new Set(entries.map((entry) => entry.code)), [entries])

  useEffect(() => {
    let active = true
    Promise.all([getTermInfo(), listSubjects()])
      .then(([currentTerm, loadedSubjects]) => {
        if (!active) return
        setTerm(currentTerm)
        setSubjects(loadedSubjects)
      })
      .catch((cause) => active && setError(cause?.message ?? "Failed to load catalog."))
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!term || !subject) return
    let active = true
    const key = `${term.termCode}:${subject}`
    const request = subject === ALL_SUBJECTS
      ? listAllCourses(term.termCode)
      : listCoursesBySubject(term.termCode, subject)
    request
      .then((loadedCourses) => {
        if (!active) return
        setCourses(loadedCourses)
        setCoursesFor({ key, error: null })
      })
      .catch((cause) => {
        if (active) setCoursesFor({ key, error: cause?.message ?? "Failed to load courses." })
      })
    return () => {
      active = false
    }
  }, [term, subject])

  const results = useMemo(() => {
    const query = filter.trim().toLowerCase()
    if (!query) return courses
    return courses.filter((course) =>
      course.code.toLowerCase().includes(query) || course.name.toLowerCase().includes(query),
    )
  }, [courses, filter])

  // Code and name order don't depend on ratings, so sort first and fetch ratings
  // for the rows actually on screen. Rating sorts need every result's rating.
  const presorted = useMemo(
    () => sortCourses(results, NO_RATINGS, sortKey, direction),
    [results, sortKey, direction],
  )
  const needsAllRatings = sortKey !== "code" && sortKey !== "name"
  const pageCount = Math.max(1, Math.ceil(results.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const pageStart = (currentPage - 1) * PAGE_SIZE
  const ratingCodes = useMemo(
    () => (needsAllRatings ? presorted : presorted.slice(pageStart, pageStart + PAGE_SIZE)).map((course) => course.code),
    [needsAllRatings, presorted, pageStart],
  )
  const { ratings, loading: ratingsLoading } = useCourseRatings(ratingCodes)
  const sortedResults = useMemo(
    () => (needsAllRatings ? sortCourses(presorted, ratings, sortKey, direction) : presorted),
    [needsAllRatings, presorted, ratings, sortKey, direction],
  )
  const visibleCourses = sortedResults.slice(pageStart, pageStart + PAGE_SIZE)

  const writeUrl = (nextSubject: string, query: string) =>
    setParams(writeCatalogSearch(nextSubject, query), { replace: true, state: { fromCatalog: true } })

  const onFilter = (value: string) => {
    setFilter(value)
    setPage(1)
    writeUrl(subject, value)
  }

  const changeSort = (nextKey: CourseSortKey) => {
    if (nextKey === sortKey) setDirection((current) => current === "asc" ? "desc" : "asc")
    else {
      setSortKey(nextKey)
      setDirection(nextKey === "code" || nextKey === "name" ? "asc" : "desc")
    }
    setPage(1)
  }

  const setView = (nextListView: boolean) => {
    setListView(nextListView)
    try {
      localStorage.setItem("course-catalog-view", nextListView ? "list" : "cards")
    } catch {
      // The view still works when browser storage is unavailable.
    }
  }

  const sortDirectionLabel = direction === "asc" ? "ascending" : "descending"

  return (
    <div className="space-y-6">
      <SampleDataBanner />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className={headingSm}>Courses</h1>
          <p className="mt-1 text-sm text-fog">
            {term ? term.name : "Loading term…"}
            {!USE_API && " · sample data"}
          </p>
        </div>
      </div>

      <div className="catalog-filters grid grid-cols-1 gap-4 md:grid-cols-[minmax(240px,1fr)_2fr]">
        <Combobox
          label="Subject"
          value={subject}
          placeholder="Type a subject (e.g. CS)"
          options={[{ value: ALL_SUBJECTS, label: "All subjects" }, ...subjects.map((item) => ({ value: item.code, label: item.name }))]}
          onChange={(code) => {
            setSubject(code)
            setFilter("")
            setPage(1)
            writeUrl(code, "")
          }}
        />
        <div className="space-y-1.5">
          <label className="block text-xs font-medium uppercase tracking-widest text-fog" htmlFor="course-catalog-search">
            Search or find your course
          </label>
          <input
            id="course-catalog-search"
            type="text"
            aria-label="Search or find your course"
            value={filter}
            onChange={(event) => onFilter(event.target.value)}
            placeholder="Course code or name, e.g. CS 136 or Algorithms"
            className={inputSurface}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1.5 text-xs font-medium uppercase tracking-widest text-fog">
            <span>Sort by</span>
            <select
              value={sortKey}
              onChange={(event) => {
                const nextKey = event.target.value as CourseSortKey
                setSortKey(nextKey)
                setDirection(nextKey === "code" || nextKey === "name" ? "asc" : "desc")
                setPage(1)
              }}
              className={`${inputSurface} min-w-48 py-2`}
            >
              {SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <button
            type="button"
            onClick={() => { setDirection((current) => current === "asc" ? "desc" : "asc"); setPage(1) }}
            aria-label={`Sort ${direction === "asc" ? "descending" : "ascending"}`}
            className={`${textLink} inline-flex min-h-10 items-center gap-1 px-2 text-sm`}
          >
            {direction === "asc" ? <ArrowUp size={15} aria-hidden="true" /> : <ArrowDown size={15} aria-hidden="true" />}
            {direction === "asc" ? "Ascending" : "Descending"}
          </button>
        </div>
        <div className="view-switch" role="group" aria-label="Catalog view">
          <span
            aria-hidden="true"
            className={`view-switch-thumb ${listView ? "translate-x-full" : "translate-x-0"}`}
          />
          <button type="button" onClick={() => setView(false)} aria-pressed={!listView} aria-label="Show cards" className="view-switch-btn">
            <Grid2X2 size={17} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => setView(true)} aria-pressed={listView} aria-label="Show list" className="view-switch-btn">
            <List size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      {(error ?? courseError) && (
        <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          {error ?? courseError}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-16 text-fog" role="status" aria-live="polite">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-gold" />
        </div>
      ) : needsAllRatings && ratingsLoading ? (
        <p className="py-12 text-center text-sm text-fog" role="status" aria-live="polite">Loading ratings…</p>
      ) : (
        <>
          <p className="text-xs text-ash">
            {results.length} course{results.length === 1 ? "" : "s"}
          </p>

          {listView ? (
            <div className="space-y-1" role="table" aria-label="Courses">
              <div className="grid grid-cols-[auto_minmax(0,1fr)_repeat(4,3.1rem)] items-end gap-1 border-b border-border px-2 pb-2 sm:grid-cols-[auto_minmax(0,1fr)_repeat(4,5rem)] sm:gap-2" role="row">
                <span role="columnheader" aria-sort={sortKey === "code" ? sortDirectionLabel : "none"}>
                  <button type="button" onClick={() => changeSort("code")} className={`${textLink} inline-flex min-h-7 items-center text-left text-xs`}>Code</button>
                </span>
                <span role="columnheader" aria-sort={sortKey === "name" ? sortDirectionLabel : "none"}>
                  <button type="button" onClick={() => changeSort("name")} className={`${textLink} inline-flex min-h-7 items-center text-left text-xs`}>Name</button>
                </span>
                {(["liked", "useful", "easy", "ratings"] as const).map((key) => (
                  <span key={key} role="columnheader" aria-sort={sortKey === key ? sortDirectionLabel : "none"} className="text-right">
                    <button type="button" onClick={() => changeSort(key)} className={`${textLink} inline-flex min-h-7 min-w-7 items-center justify-end text-right text-[10px] sm:text-xs`}>
                      {key === "ratings" ? "Ratings" : key[0].toUpperCase() + key.slice(1)}
                    </button>
                  </span>
                ))}
              </div>
              {visibleCourses.map((course) => {
                const rating = ratings.get(course.code)
                return (
                  <div
                    key={course.code}
                    role="row"
                    className={`${cardSurface} relative grid grid-cols-[auto_minmax(0,1fr)_repeat(4,3.1rem)] items-center gap-1 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted focus-within:bg-muted sm:grid-cols-[auto_minmax(0,1fr)_repeat(4,5rem)] sm:gap-2`}
                  >
                    <span role="cell" className="col-span-2 min-w-0">
                      <Link
                        to={`/app/courses/${encodeURIComponent(course.code)}`}
                        className="flex min-w-0 flex-col gap-0.5 after:absolute after:inset-0 sm:flex-row sm:items-center sm:gap-2"
                      >
                        <span className="flex items-center gap-2">
                          <span className="shrink-0 rounded bg-gold-soft px-1.5 py-0.5 font-mono text-[11px] font-medium text-gold">{course.code}</span>
                          {addedCodes.has(course.code) && <span className="rounded border border-green-500/30 bg-green-500/10 px-1 py-0.5 text-[9px] font-medium uppercase text-green-400">Added</span>}
                        </span>
                        <span className="min-w-0 truncate text-xs text-bone sm:text-sm">{course.name}</span>
                      </Link>
                    </span>
                    <span role="cell" className="text-right text-xs text-fog">{ratingText(metric(rating, "liked"))}</span>
                    <span role="cell" className="text-right text-xs text-fog">{ratingText(metric(rating, "useful"))}</span>
                    <span role="cell" className="text-right text-xs text-fog">{ratingText(metric(rating, "easy"))}</span>
                    <span role="cell" className="text-right text-xs text-fog">{ratingCount(rating)}</span>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {visibleCourses.map((course) => (
                <Link
                  key={course.code}
                  to={`/app/courses/${encodeURIComponent(course.code)}`}
                  className={`${cardSurface} course-card group`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="inline-block rounded-md bg-gold-soft px-2 py-1 font-mono text-xs font-medium text-gold">{course.code}</span>
                      <p className="mt-3 text-[15px] font-semibold leading-snug text-bone">{course.name}</p>
                    </div>
                    {addedCodes.has(course.code) && (
                      <span className="flex-shrink-0 rounded-full border border-green-500/30 bg-green-500/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-green-400">Added</span>
                    )}
                  </div>
                  {subject !== ALL_SUBJECTS && course.description && (
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-fog">{course.description}</p>
                  )}
                  <div className="mb-4 mt-3">
                    <RatingBadges rating={ratings.get(course.code) ?? null} />
                  </div>
                  <div className="course-card-footer flex items-center gap-3 text-xs text-ash">
                    {subject !== ALL_SUBJECTS && course.requirements && <span className="line-clamp-1">{course.requirements}</span>}
                    <span className={`${textLink} ml-auto flex-shrink-0 text-xs`}>Details →</span>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {results.length === 0 && (
            <div className={`${cardSurface} p-8 text-center text-sm text-fog`}>
              <p className="font-medium text-bone">No courses match your search.</p>
              <p className="mt-2">Try a different course number, title, or subject.</p>
              {filter && <button type="button" onClick={() => onFilter("")} className={`${textLink} mt-4`}>Clear search</button>}
            </div>
          )}

          {results.length > PAGE_SIZE && (
            <nav className="flex flex-wrap items-center justify-center gap-3 pt-2" aria-label="Course pages">
              <button type="button" disabled={currentPage <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className={`${textLink} inline-flex min-h-9 items-center gap-1 px-2 disabled:opacity-40`}>
                <ChevronLeft size={16} aria-hidden="true" /> Previous
              </button>
              <span className="text-sm text-fog" aria-live="polite">Page {currentPage} of {pageCount}</span>
              <button type="button" disabled={currentPage >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))} className={`${textLink} inline-flex min-h-9 items-center gap-1 px-2 disabled:opacity-40`}>
                Next <ChevronRight size={16} aria-hidden="true" />
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  )
}
