import type { Course } from "./courses"
import type { FlowRating } from "./uwflow"

export type CourseSortKey = "code" | "name" | "liked" | "useful" | "easy" | "ratings"
export type SortDirection = "asc" | "desc"

function ratingValue(rating: FlowRating | null | undefined, key: CourseSortKey) {
  if (!rating || rating.filled < 1) return null
  if (key === "ratings") return rating.filled
  if (key === "liked" || key === "useful" || key === "easy") return rating[key]
  return null
}

/** Placeholders replace a digit with X (CS 1XX, CS 23X). A suffix (ENGL 108X) is a real course. */
function isPlaceholder(code: string) {
  return /^\d{0,2}X/i.test(code.split(" ")[1] ?? "")
}

/** Sort catalog results while keeping transfer placeholders at the end. */
export function sortCourses(
  courses: Course[],
  ratings: Map<string, FlowRating | null>,
  key: CourseSortKey,
  direction: SortDirection,
): Course[] {
  const sign = direction === "asc" ? 1 : -1
  return [...courses].sort((a, b) => {
    const aPlaceholder = isPlaceholder(a.code)
    const bPlaceholder = isPlaceholder(b.code)
    if (aPlaceholder !== bPlaceholder) return aPlaceholder ? 1 : -1

    if (key === "code" || key === "name") {
      const compared = a[key].localeCompare(b[key], undefined, { numeric: true, sensitivity: "base" })
      return compared === 0 ? a.code.localeCompare(b.code, undefined, { numeric: true }) : compared * sign
    }

    const aValue = ratingValue(ratings.get(a.code), key)
    const bValue = ratingValue(ratings.get(b.code), key)
    if (aValue == null || bValue == null) {
      if (aValue == null && bValue != null) return 1
      if (aValue != null && bValue == null) return -1
    } else if (aValue !== bValue) {
      return (aValue < bValue ? -1 : 1) * sign
    }
    return a.code.localeCompare(b.code, undefined, { numeric: true })
  })
}
