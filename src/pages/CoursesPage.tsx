import { useEffect, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import Combobox from "../components/Combobox"
import {
  getTermInfo,
  listCoursesBySubject,
  listSubjects,
  USE_API,
} from "../lib/catalog/catalog"
import type { Course } from "../lib/catalog/courses"
import { useTimetable } from "../lib/schedule/timetable"
import { useCourseRatings } from "../lib/catalog/uwflow"
import { RatingBadges } from "../components/CourseRating"
import { cardSurface, headingSm, inputSurface } from "../lib/ui"

export default function CoursesPage() {
  const [params, setParams] = useSearchParams()
  const initialQ = params.get("q") ?? ""

  const [term, setTerm] = useState<{ termCode: string; name: string } | null>(null)
  const [subjects, setSubjects] = useState<{ code: string; name: string }[]>([])
  const [subject, setSubject] = useState("")
  const [filter, setFilter] = useState("")
  const [courses, setCourses] = useState<Course[]>([])
  // Which term+subject the current `courses` belong to, and its load error.
  const [coursesFor, setCoursesFor] = useState<{ key: string; error: string | null } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const coursesKey = term && subject ? `${term.termCode}:${subject}` : ""
  const loading = !!coursesKey && coursesFor?.key !== coursesKey
  const courseError = coursesFor?.key === coursesKey ? coursesFor.error : null

  const { entries } = useTimetable()
  const addedCodes = useMemo(
    () => new Set(entries.map((e) => e.code)),
    [entries]
  )

  // Load term + subjects once. Seed subject/filter from the navbar `?q=`.
  useEffect(() => {
    let active = true
    Promise.all([getTermInfo(), listSubjects()])
      .then(([t, subs]) => {
        if (!active) return
        setTerm(t)
        setSubjects(subs)

        const q = initialQ.trim()
        const m = q.match(/^([A-Za-z]+)\s*(.*)$/)
        const guess = m?.[1]?.toUpperCase()
        if (guess && subs.some((s) => s.code === guess)) {
          setSubject(guess)
          setFilter(m?.[2] ?? "")
        } else {
          setSubject(subs.find((s) => s.code === "CS")?.code ?? subs[0]?.code ?? "")
          setFilter(q)
        }
      })
      .catch((e) => active && setError(e?.message ?? "Failed to load catalog."))
    return () => {
      active = false
    }
  }, [initialQ])

  // Load courses whenever the subject changes.
  useEffect(() => {
    if (!term || !subject) return
    let active = true
    const key = `${term.termCode}:${subject}`
    listCoursesBySubject(term.termCode, subject)
      .then((cs) => {
        if (!active) return
        setCourses(cs)
        setCoursesFor({ key, error: null })
      })
      .catch((e) => {
        if (active) setCoursesFor({ key, error: e?.message ?? "Failed to load courses." })
      })
    return () => {
      active = false
    }
  }, [term, subject])

  const results = useMemo(() => {
    const q = filter.trim().toLowerCase()
    if (!q) return courses
    return courses.filter(
      (c) =>
        c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)
    )
  }, [courses, filter])

  // UW Flow ratings for the courses currently shown.
  const ratings = useCourseRatings(useMemo(() => results.map((c) => c.code), [results]))

  const onFilter = (value: string) => {
    setFilter(value)
    setParams({ q: `${subject} ${value}`.trim() }, { replace: true })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className={headingSm}>Courses</h1>
          <p className="mt-1 text-sm text-fog">
            {term ? term.name : "Loading term…"}
            {!USE_API && " · sample data (no API key)"}
          </p>
        </div>
      </div>

      <div className="catalog-filters grid grid-cols-1 gap-4 md:grid-cols-[minmax(240px,1fr)_2fr]">
        <Combobox
          label="Subject"
          value={subject}
          placeholder="Type a subject (e.g. CS)"
          options={subjects.map((s) => ({ value: s.code, label: s.name }))}
          onChange={(code) => {
            setSubject(code)
            setFilter("")
            setParams({ q: code }, { replace: true })
          }}
        />
        <div className="space-y-1.5">
          <label className="block text-xs font-medium uppercase tracking-widest text-fog">
            Filter
          </label>
          <input
            type="text"
            aria-label="Filter courses by number or title"
            value={filter}
            onChange={(e) => onFilter(e.target.value)}
            placeholder="Filter by number or title (e.g. 136, Algorithm)"
            className={inputSurface}
          />
        </div>
      </div>

      {(error ?? courseError) && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          {error ?? courseError}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-16 text-fog">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-gold" />
        </div>
      ) : (
        <>
          <p className="text-xs text-ash">
            {results.length} course{results.length === 1 ? "" : "s"}
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {results.map((c) => (
              <Link
                key={c.code}
                to={`/app/courses/${encodeURIComponent(c.code)}`}
                className={`${cardSurface} course-card group`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="inline-block rounded-md bg-gold-soft px-2 py-1 font-mono text-xs font-medium text-gold">
                      {c.code}
                    </span>
                    <p className="mt-3 text-[15px] font-semibold leading-snug text-bone">{c.name}</p>
                  </div>
                  {addedCodes.has(c.code) && (
                    <span className="flex-shrink-0 rounded-full border border-green-500/30 bg-green-500/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-green-400">
                      Added
                    </span>
                  )}
                </div>
                {c.description && (
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-fog">
                    {c.description}
                  </p>
                )}
                <div className="mb-4 mt-3">
                  <RatingBadges rating={ratings.get(c.code) ?? null} />
                </div>
                <div className="course-card-footer flex items-center gap-3 text-xs text-ash">
                  {c.requirements && (
                    <span className="line-clamp-1">{c.requirements}</span>
                  )}
                  <span className="ml-auto flex-shrink-0 text-gold transition group-hover:text-gold">
                    View →
                  </span>
                </div>
              </Link>
            ))}

            {results.length === 0 && (
              <div className={`${cardSurface} col-span-full p-8 text-center text-sm text-fog`}>
                <p className="font-medium text-bone">No courses match your search.</p>
                <p className="mt-2">Try a different course number, title, or subject.</p>
                {filter && <button type="button" onClick={() => onFilter("")} className="mt-4 text-gold underline underline-offset-4">Clear filter</button>}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
