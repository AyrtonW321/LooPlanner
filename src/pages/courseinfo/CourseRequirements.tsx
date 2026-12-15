import { Fragment } from "react"
import { Link } from "react-router-dom"
import type { PrereqClause } from "../../lib/prereq/requirements"

// Colour a prerequisite chip. Within an OR clause that's already satisfied,
// the un-taken alternatives are shown neutral (you only need one).
function chipClass(have: Set<string>, pcode: string, minGrade: number | undefined, clauseSatisfied: boolean) {
  if (have.has(pcode) && !minGrade) return "border-green-500/40 bg-green-500/10 text-green-300"
  if (minGrade) return "border-gold/40 bg-gold/10 text-gold"
  if (clauseSatisfied) return "border-border bg-muted text-fog"
  return "border-red-500/40 bg-red-500/10 text-red-300"
}

/** Prerequisites — clauses are ANDed, routes within each clause are ORed. */
export function Prerequisites({ clauses, have }: { clauses: PrereqClause[]; have: Set<string> }) {
  if (clauses.length === 0) return null
  return (
    <div className="mt-4">
      <p className="mb-1.5 text-xs font-medium uppercase tracking-widest text-fog">Prerequisites</p>
      <div className="space-y-1.5">
        {clauses.map((clause, ci) => {
          const satisfied = clause.some((route) => route.every((course) => have.has(course.code)))
          return (
            <div key={ci} className="flex flex-wrap items-center gap-1.5">
              {ci > 0 && <span className="mr-1 text-[10px] font-medium uppercase text-ash">and</span>}
              {clause.map((route, ri) => (
                <Fragment key={route.map((course) => course.code).join("+")}>
                  {ri > 0 && <span className="text-[10px] text-ash">or</span>}
                  {/* A multi-course route is one boxed group, so its parts never wrap apart. */}
                  <span
                    className={
                      route.length > 1
                        ? "inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-xl border border-border px-1.5 py-1"
                        : "contents"
                    }
                  >
                  {route.map((course, pi) => (
                    <Fragment key={course.code}>
                      {pi > 0 && <span className="text-[10px] text-ash">and</span>}
                      <Link
                        to={`/app/courses/${encodeURIComponent(course.code)}`}
                        title={
                          course.minGrade
                            ? `Needs at least ${course.minGrade}%`
                            : have.has(course.code)
                            ? "Requirement met"
                            : "You haven't planned this yet"
                        }
                        className={`rounded-full border px-2.5 py-1 text-xs font-mono font-medium transition hover:brightness-125 ${chipClass(
                          have,
                          course.code,
                          course.minGrade,
                          satisfied
                        )}`}
                      >
                        {course.code}
                        {course.minGrade ? ` ≥${course.minGrade}%` : ""}
                      </Link>
                    </Fragment>
                  ))}
                  </span>
                </Fragment>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function LeadsTo({ codes }: { codes: string[] }) {
  if (codes.length === 0) return null
  return (
    <div className="mt-4">
      <p className="mb-1.5 text-xs font-medium uppercase tracking-widest text-fog">Leads to</p>
      <div className="flex flex-wrap gap-2">
        {codes.map((lc) => (
          <Link
            key={lc}
            to={`/app/courses/${encodeURIComponent(lc)}`}
            className="rounded-full border border-border bg-muted px-2.5 py-1 font-mono text-xs font-medium text-fog transition hover:border-gold/40 hover:text-gold"
          >
            {lc}
          </Link>
        ))}
      </div>
    </div>
  )
}
