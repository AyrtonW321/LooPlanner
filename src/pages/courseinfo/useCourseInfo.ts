import { useEffect, useState } from "react"
import { getCourseWithSections, getTermInfo } from "../../lib/catalog/catalog"
import type { Course } from "../../lib/catalog/courses"

type Result = { key: string; course: Course | null; termCode: string; error: string | null }

/** Loads a course (with sections) for the current term. `loading` is derived from the requested code. */
export function useCourseInfo(code: string) {
  const [res, setRes] = useState<Result | null>(null)

  useEffect(() => {
    let active = true
    let tc: string | undefined
    getTermInfo()
      .then((t) => {
        tc = t.termCode
        return getCourseWithSections(t.termCode, code)
      })
      .then((c) => {
        if (!active) return
        setRes({ key: code, course: c ?? null, termCode: tc ?? "", error: c ? null : "Course not found." })
      })
      .catch((e) => {
        if (!active) return
        setRes((prev) => ({
          key: code,
          course: prev?.course ?? null,
          termCode: tc ?? prev?.termCode ?? "",
          error: e?.message ?? "Failed to load course.",
        }))
      })
    return () => {
      active = false
    }
  }, [code])

  return {
    loading: res?.key !== code,
    course: res?.course ?? null,
    termCode: res?.termCode ?? "",
    error: res?.key === code ? res.error : null,
  }
}
