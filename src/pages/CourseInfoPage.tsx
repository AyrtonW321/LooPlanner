import { useMemo, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { useTimetable } from "../lib/schedule/timetable"
import { useDegreePlan } from "../lib/data/degreePlan"
import { useCompleted } from "../lib/data/completed"
import { useProfileMeta } from "../lib/data/profile"
import { useCoopPlan } from "../lib/data/coop"
import { planStatus } from "../lib/data/planStatus"
import { PREREQS } from "../lib/prereq/requirements"
import { parsePrereqClauses } from "../lib/prereq/prereqParser"
import { usePrereqIndex } from "../lib/prereq/usePrereq"
import { useCourseRating } from "../lib/catalog/uwflow"
import {
  checkCourseSeasonMismatch,
  deriveTermSeasons,
  formatUsuallyOffered,
  useOfferedSeasons,
} from "../lib/catalog/offered"
import { RatingCard } from "../components/CourseRating"
import SampleDataBanner from "../components/SampleDataBanner"
import { cardSurface, headingSm, textLink } from "../lib/ui"
import { useCourseInfo } from "./courseinfo/useCourseInfo"
import { LeadsTo, Prerequisites } from "./courseinfo/CourseRequirements"
import SectionCard from "./courseinfo/SectionCard"
import PlanCard from "./courseinfo/PlanCard"

export default function CourseInfoPage() {
  const { code } = useParams<{ code: string }>()
  const navigate = useNavigate()
  const decoded = code ? decodeURIComponent(code) : ""

  const { course, termCode, loading, error } = useCourseInfo(decoded)
  const [chosenTerm, setChosenTerm] = useState<{ code: string; term: string } | null>(null)

  const { has, add, remove } = useTimetable()
  const { plan, addCourse } = useDegreePlan()
  const { codes: completedCodes } = useCompleted()
  const { meta } = useProfileMeta()
  const { slots } = useCoopPlan()
  const offered = useOfferedSeasons()
  const status = planStatus(decoded, plan, completedCodes, meta?.currentTerm)
  // A term the student picked applies to this course only; otherwise follow the plan.
  const planTerm = chosenTerm?.code === decoded ? chosenTerm.term : status.term
  const { leadsTo: leadsToIndex } = usePrereqIndex()
  const { rating } = useCourseRating(decoded)

  const termSeasons = useMemo(
    () => deriveTermSeasons(slots, meta?.gradTerm),
    [slots, meta?.gradTerm]
  )
  const usuallyOffered = useMemo(
    () => formatUsuallyOffered(offered[decoded]),
    [offered, decoded]
  )
  const seasonNote = useMemo(() => {
    const mismatch = checkCourseSeasonMismatch({
      code: decoded,
      term: planTerm,
      termSeason: termSeasons[planTerm],
      offered,
    })
    if (!mismatch) return null
    return `Usually offered in ${mismatch.usualSeasons.join(", ")} (last seen). ${planTerm} is a ${mismatch.termSeason} term.`
  }, [decoded, planTerm, termSeasons, offered])

  // Everything the student has completed or planned — used to colour prereqs.
  const have = useMemo(() => {
    const set = new Set<string>(completedCodes)
    for (const list of Object.values(plan)) for (const c of list) set.add(c.code)
    return set
  }, [plan, completedCodes])

  // Parse the course's requirements into AND-clauses of prerequisite routes;
  // fall back to hand-curated clauses when the catalog has no parsed rules.
  const clauses = useMemo(() => {
    const parsed = parsePrereqClauses(course?.requirements)
    if (parsed.length) return parsed
    return PREREQS[decoded] ?? []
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
      <Link to="/app/courses" className={`${textLink} text-sm`}>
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
      <SampleDataBanner />
      <Link to="/app/courses" className={`${textLink} inline-flex min-h-7 items-center text-sm`}>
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
            {usuallyOffered && (
              <p className="mt-3 text-sm text-fog">
                <span className="font-medium text-mist">Usually offered:</span> {usuallyOffered}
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

          <Link to="/app/timetable" className={`${textLink} inline-flex min-h-7 items-center text-sm`}>
            View my timetable →
          </Link>
        </div>

        {/* Sidebar: add-to-plan + UW Flow ratings, sticky at lg+. */}
        <div className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          <PlanCard
            planTerm={planTerm}
            onTermChange={(term) => setChosenTerm({ code: decoded, term })}
            state={status.state}
            seasonNote={seasonNote}
            onAdd={() => addCourse(planTerm, { code: course.code, name: course.name })}
            onOpenPlanner={() => navigate("/app/planner")}
          />
          <RatingCard code={course.code} rating={rating} />
        </div>
      </div>
    </div>
  )
}
