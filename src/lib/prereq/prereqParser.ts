import type { PrereqClause, PrereqRoute, ReqCourse } from "./requirements"

type CourseToken = { start: number; end: number; course: ReqCourse }
type Expr =
  | { kind: "course"; course: ReqCourse }
  | { kind: "and"; left: Expr; right: Expr }
  | { kind: "or"; left: Expr; right: Expr }
type Token =
  | { kind: "course"; course: ReqCourse }
  | { kind: "and" | "or" | "clause" | "slash" | "open" | "close" }
type OneOfRange = { start: number; bodyStart: number; end: number }

// Subjects are capitals only, so prose such as "the 300-level" is never a course.
// A bare number followed by "-level" is a level, not a course.
const NOT_A_COURSE = String.raw`(?!\s*%|-?\s*level|-\s)`
const COURSE_RE = new RegExp(String.raw`\b([A-Z]{2,8})\s*(\d{3}[A-Z]?)${NOT_A_COURSE}|\b(\d{3}[A-Z]?)${NOT_A_COURSE}`, "g")
const TOKEN_RE = new RegExp(
  String.raw`\b(and|or)\b|\b([A-Z]{2,8})\s*(\d{3}[A-Z]?)${NOT_A_COURSE}|\b(\d{3}[A-Z]?)${NOT_A_COURSE}|[(),;/]`,
  "g"
)

/** Rewrite shorthand the scanner cannot see: "230or240", "PHIL/PSYCH 256", "(minimum grade 80%)". */
function normalize(segment: string): string {
  return segment
    .replace(/(\d)(and|or)(?=\d|[A-Z])/g, "$1 $2 ")
    .replace(/\b([A-Z]{2,8})((?:\/[A-Z]{2,8})+)\s*(\d{3}[A-Z]?)/g, (_, first: string, rest: string, number: string) =>
      [first, ...rest.slice(1).split("/")].map((subject) => `${subject} ${number}`).join("/")
    )
    .replace(/\(\s*(?:minimum\s+)?grade\s+(?:of\s+)?(\d{2,3})\s*%\s*\)/gi, " with grade of at least $1% ")
}

function prereqSegment(text: string): string {
  const start = text.toLowerCase().indexOf("prereq")
  if (start < 0) return ""
  let segment = text.slice(start)
  for (const keyword of ["coreq", "antireq"]) {
    const end = segment.toLowerCase().indexOf(keyword)
    if (end >= 0) segment = segment.slice(0, end)
  }
  return normalize(segment)
}

/** Scan course codes in order; a bare number inherits the previous subject. */
function scanCourses(text: string): CourseToken[] {
  const courses: CourseToken[] = []
  let lastSubject = ""
  COURSE_RE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = COURSE_RE.exec(text))) {
    if (match[1]) lastSubject = match[1]
    else if (!lastSubject) continue

    courses.push({
      start: match.index,
      end: match.index + match[0].length,
      course: { code: `${lastSubject} ${match[2] ?? match[3]}` },
    })
  }
  return courses
}

function depthAt(text: string, index: number): number {
  let depth = 0
  for (let i = 0; i < index; i += 1) {
    if (text[i] === "(") depth += 1
    else if (text[i] === ")") depth = Math.max(0, depth - 1)
  }
  return depth
}

/** End of a "one of" list: a ";" at its own bracket level, or the bracket that closes it. */
function listEnd(text: string, from: number): number {
  const baseDepth = depthAt(text, from)
  let depth = baseDepth
  for (let i = from; i < text.length; i += 1) {
    if (text[i] === ";" && depth === baseDepth) return i
    if (text[i] === "(") depth += 1
    else if (text[i] === ")") {
      if (baseDepth > 0 && depth === baseDepth) return i
      depth = Math.max(0, depth - 1)
    }
  }
  return text.length
}

/** Commas in a "One of" list are alternatives through its containing group. */
function oneOfCommaRanges(text: string): OneOfRange[] {
  const ranges: OneOfRange[] = []
  const oneOf = /\bone\s+of\b/gi
  let match: RegExpExecArray | null
  while ((match = oneOf.exec(text))) {
    ranges.push({ start: match.index, bodyStart: oneOf.lastIndex, end: listEnd(text, oneOf.lastIndex) })
  }
  return ranges
}

function parenthesisBounds(text: string, index: number): { open: number; close: number } | undefined {
  const stack: number[] = []
  for (let i = 0; i < index; i += 1) {
    if (text[i] === "(") stack.push(i)
    else if (text[i] === ")") stack.pop()
  }
  const open = stack.at(-1)
  if (open === undefined) return undefined

  let depth = 0
  for (let i = open; i < text.length; i += 1) {
    if (text[i] === "(") depth += 1
    else if (text[i] === ")") {
      depth -= 1
      if (depth === 0) return { open, close: i }
    }
  }
  return undefined
}

function gradeMap(text: string, courses: CourseToken[]): Map<string, number> {
  const grades = new Map<string, number>()
  const assign = (course: CourseToken | undefined, grade: number) => {
    if (course) grades.set(course.course.code, grade)
  }

  // Explicit "NN% in COURSE" marks the following course. "in one of" marks
  // every course in that following alternative list.
  const gradeIn = /(\d{2,3})\s*%\s*(?:or\s+higher\s*)?in\s+(one\s+of\s+)?/gi
  let match: RegExpExecArray | null
  while ((match = gradeIn.exec(text))) {
    const grade = Number(match[1])
    const start = match.index + match[0].length
    const following = courses.filter((course) => course.start >= start)
    if (!match[2]) {
      assign(following[0], grade)
      continue
    }

    const end = listEnd(text, start)
    for (const course of following) {
      if (course.start >= end) break
      assign(course, grade)
    }
  }

  // When the grade phrase follows a course, it applies to that course. A grade
  // at the end of an OR-list in parentheses applies to that whole group.
  const gradeAfter = /\bwith\s+(?:(?:a\s+)?(?:minimum\s+)?grade(?:\s+of)?\s+)?(?:at\s+least\s+)?(\d{2,3})\s*%\s*(?:or\s+higher)?/gi
  while ((match = gradeAfter.exec(text))) {
    if (/^\s+in\b/i.test(text.slice(match.index + match[0].length))) continue
    const grade = Number(match[1])
    const prior = [...courses].reverse().find((course) => course.end <= match!.index)
    assign(prior, grade)

    const bounds = parenthesisBounds(text, match.index)
    if (!bounds || text.slice(match.index + match[0].length, bounds.close).trim()) continue
    const groupCourses = courses.filter(
      (course) => course.start > bounds.open && course.end <= match!.index
    )
    const groupText = text.slice(bounds.open + 1, match.index)
    if (groupCourses.length > 1 && /\bor\b|,|\//i.test(groupText) && !/\band\b/i.test(groupText)) {
      for (const course of groupCourses) assign(course, grade)
    }
  }

  return grades
}

function combine(kind: "and" | "or", left: Expr | null, right: Expr | null): Expr | null {
  if (!left) return right
  if (!right) return left
  return { kind, left, right }
}

function tokenize(text: string, grades: Map<string, number>): Token[] {
  const oneOfRanges = oneOfCommaRanges(text)
  const tokenText = text.replace(/\d{2,3}\s*%\s*(?:or\s+higher)?/gi, (grade) => " ".repeat(grade.length))
  const events: { index: number; priority: number; token: Token }[] = []
  let lastSubject = ""
  TOKEN_RE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = TOKEN_RE.exec(tokenText))) {
    if (match[1]) {
      events.push({ index: match.index, priority: 0, token: { kind: match[1].toLowerCase() as "and" | "or" } })
    } else if (match[2] && match[3]) {
      lastSubject = match[2].toUpperCase()
      const code = `${lastSubject} ${match[3].toUpperCase()}`
      const minGrade = grades.get(code)
      events.push({
        index: match.index,
        priority: 0,
        token: { kind: "course", course: minGrade === undefined ? { code } : { code, minGrade } },
      })
    } else if (match[4]) {
      if (!lastSubject) continue
      const code = `${lastSubject} ${match[4].toUpperCase()}`
      const minGrade = grades.get(code)
      events.push({
        index: match.index,
        priority: 0,
        token: { kind: "course", course: minGrade === undefined ? { code } : { code, minGrade } },
      })
    } else if (match[0] === "(") events.push({ index: match.index, priority: 0, token: { kind: "open" } })
    else if (match[0] === ")") events.push({ index: match.index, priority: 1, token: { kind: "close" } })
    else if (match[0] === "/") events.push({ index: match.index, priority: 0, token: { kind: "slash" } })
    else if (match[0] === ";") events.push({ index: match.index, priority: 0, token: { kind: "clause" } })
    else {
      const commaIsOr = oneOfRanges.some((range) => match!.index >= range.start && match!.index < range.end)
      events.push({ index: match.index, priority: 0, token: { kind: commaIsOr ? "or" : "clause" } })
    }
  }

  for (const range of oneOfRanges) {
    events.push({ index: range.bodyStart, priority: -1, token: { kind: "open" } })
    events.push({ index: range.end, priority: -1, token: { kind: "close" } })
  }
  events.sort((a, b) => a.index - b.index || a.priority - b.priority)
  return events.map((event) => event.token)
}

function expression(tokens: Token[]): Expr | null {
  let cursor = 0

  const parseClauses = (): Expr | null => {
    let value = parseOr()
    while (tokens[cursor]?.kind === "clause") {
      cursor += 1
      value = combine("and", value, parseOr())
    }
    return value
  }

  const parsePrimary = (): Expr | null => {
    const token = tokens[cursor]
    if (!token) return null
    if (token.kind === "open") {
      cursor += 1
      const inner = parseClauses()
      if (tokens[cursor]?.kind === "close") cursor += 1
      return inner
    }
    if (token.kind === "course") {
      cursor += 1
      let value: Expr = { kind: "course", course: token.course }
      while (tokens[cursor]?.kind === "slash") {
        cursor += 1
        value = combine("or", value, parsePrimary()) ?? value
      }
      return value
    }
    return null
  }

  const parseAnd = (): Expr | null => {
    let value = parsePrimary()
    while (tokens[cursor]?.kind === "and") {
      cursor += 1
      value = combine("and", value, parsePrimary())
    }
    return value
  }

  const parseOr = (): Expr | null => {
    let value = parseAnd()
    while (tokens[cursor]?.kind === "or") {
      cursor += 1
      value = combine("or", value, parseAnd())
    }
    return value
  }

  // Skip a token that cannot start anything (stray bracket, dangling "and")
  // instead of dropping the rest of the text.
  let value: Expr | null = null
  while (cursor < tokens.length) {
    const before = cursor
    value = combine("and", value, parseClauses())
    if (cursor === before) cursor += 1
  }
  return value
}

function routesFor(expr: Expr): PrereqRoute[] {
  if (expr.kind === "course") return [[expr.course]]
  if (expr.kind === "or") return [...routesFor(expr.left), ...routesFor(expr.right)]

  const left = routesFor(expr.left)
  const right = routesFor(expr.right)
  return left.flatMap((leftRoute) => right.map((rightRoute) => [...leftRoute, ...rightRoute]))
}

function clausesFor(expr: Expr): PrereqClause[] {
  if (expr.kind === "and") return [...clausesFor(expr.left), ...clausesFor(expr.right)]
  if (expr.kind === "or") return [routesFor(expr)]
  return [[[expr.course]]]
}

/** Parse UW's free-text prerequisite description into ANDed clauses of routes. */
export function parsePrereqClauses(text: string | undefined | null): PrereqClause[] {
  if (!text) return []
  const segment = prereqSegment(text)
  if (!segment.trim()) return []
  const courses = scanCourses(segment)
  if (courses.length === 0) return []

  const expr = expression(tokenize(segment, gradeMap(segment, courses)))
  return expr ? clausesFor(expr) : []
}
