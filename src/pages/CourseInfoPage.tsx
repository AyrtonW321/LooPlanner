import { useMemo, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { useTimetable } from "../lib/schedule/timetable"
import { useDegreePlan } from "../lib/data/degreePlan"
import { useCompleted } from "../lib/data/completed"
import { PREREQS } from "../lib/prereq/requirements"
import { parsePrereqClauses } from "../lib/prereq/prereqParser"
import { usePrereqIndex } from "../lib/prereq/usePrereq"
import { useCourseRating } from "../lib/catalog/uwflow"
import { RatingCard } from "../components/CourseRating"
import { cardSurface, headingSm } from "../lib/ui"
import { useCourseInfo } from "./courseinfo/useCourseInfo"
import { LeadsTo, Prerequisites } from "./courseinfo/CourseRequirements"
import SectionCard from "./courseinfo/SectionCard"
import PlanCard from "./courseinfo/PlanCard"

export default function CourseInfoPage() {
  const { code } = useParams<{ code: string }>()
  const navigate = useNavigate()
  const decoded = code ? decodeURIComponent(code) : ""

  const { course, termCode, loading, error } = useCourseInfo(decoded)
  const [planTerm, setPlanTerm] = useState("1A")

  const { has, add, remove } = useTimetable()
  const { plan, addCourse } = useDegreePlan()
  const { codes: completedCodes } = useCompleted()
  const { leadsTo: leadsToIndex } = usePrereqIndex()
  const { rating } = useCourseRating(decoded)

  // Everything the student has completed or planned — used to colour prereqs.
  const have = useMemo(() => {
    const set = new Set<string>(completedCodes)
    for (const list of Object.values(plan)) for (const c of list) set.add(c.code)
    return set
  }, [plan, completedCodes])

  // Parse the course's requirements into AND-clauses of OR-alternatives;
  // fall back to hand-curated prereqs (as single-alternative clauses).
  const clauses = useMemo(() => {
    const parsed = parsePrereqClauses(course?.requirements)
    if (parsed.length) return parsed
    return (PREREQS[decoded] ?? []).map((rc) => [rc])
  }, [decoded, course])
  const leadsTo = useMemo(() => leadsToIndex(decoded), [decoded, leadsToIndex])

  if (loading) {
    return (
      <div className="flex justify-center py-20 text-fog">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-gold" />
      </div>
    )
  }

  if (!course) {
    return (
      <div className="space-y-4">
        <Link to="/app/courses" className="text-sm text-gold hover:brightness-110">
          ← Back to courses
        </Link>
        <div className={`${cardSurface} p-8 text-center text-sm text-fog`}>
          {error ?? "Course not found."}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Link to="/app/courses" className="inline-block text-sm text-gold hover:brightness-110">
        ← Back to courses
      </Link>

      {/* Main content (left) + sticky plan/rating sidebar (right) at lg+. */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_280px]">
        <div className="space-y-6">
          {/* Header */}
          <div className={`${cardSurface} p-6`}>
            <span className="font-mono text-lg font-medium text-gold">{course.code}</span>
            <h1 className={`mt-2 ${headingSm}`}>{course.name}</h1>
            {course.description && (
              <p className="mt-3 text-sm leading-relaxed text-mist">{course.description}</p>
            )}
            {course.requirements && (
              <p className="mt-3 text-sm text-fog">
                <span className="font-medium text-mist">Requirements:</span> {course.requirements}
              </p>
            )}
            <Prerequisites clauses={clauses} have={have} />
            <LeadsTo codes={leadsTo} />
          </div>

          {/* Sections */}
          <div className="space-y-3">
            <h2 className="text-sm font-medium text-bone">
              Sections {course.sections.length > 0 && `(${course.sections.length})`}
            </h2>

            {course.sections.length === 0 && (
              <div className={`${cardSurface} p-6 text-sm text-fog`}>
                No scheduled sections for this term yet.
              </div>
            )}

            {course.sections.map((s) => (
              <SectionCard
                key={s.id}
                course={course}
                section={s}
                added={has(s.id)}
                termCode={termCode}
                planTerm={planTerm}
                onAdd={add}
                onRemove={remove}
              />
            ))}
          </div>

          <Link to="/app/timetable" className="inline-block text-sm text-gold hover:brightness-110">
            View my timetable →
          </Link>
        </div>

        {/* Sidebar: add-to-plan + UW Flow ratings, sticky at lg+. */}
        <div className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          <PlanCard
            planTerm={planTerm}
            onTermChange={setPlanTerm}
            alreadyPlanned={have.has(course.code)}
            onAdd={() => addCourse(planTerm, { code: course.code, name: course.name })}
            onOpenPlanner={() => navigate("/app/planner")}
          />
          <RatingCard code={course.code} rating={rating} />
        </div>
      </div>
    </div>
  )
}
