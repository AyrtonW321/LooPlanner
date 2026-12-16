import { describe, expect, it } from "vitest"
import { normalizeProxyBase, resolveAllowedUwPath } from "./uwProxyPath"

describe("resolveAllowedUwPath", () => {
  it("allows every UW Open Data v3 path used by the app", () => {
    expect(resolveAllowedUwPath("/Terms")?.path).toBe("/Terms")
    expect(resolveAllowedUwPath("/Terms/current")?.path).toBe("/Terms/current")
    expect(resolveAllowedUwPath("/Subjects")?.path).toBe("/Subjects")
    expect(resolveAllowedUwPath("/Courses/1261")?.path).toBe("/Courses/1261")
    expect(resolveAllowedUwPath("/Courses/1261/CS")?.path).toBe("/Courses/1261/CS")
    expect(resolveAllowedUwPath("/ClassSchedules/1261/CS/136L")?.path).toBe(
      "/ClassSchedules/1261/CS/136L",
    )
    expect(resolveAllowedUwPath("Terms/current")?.path).toBe("/Terms/current")
  })

  it("uses shorter cache duration for class schedules than catalog metadata", () => {
    const subjects = resolveAllowedUwPath("/Subjects")
    const schedules = resolveAllowedUwPath("/ClassSchedules/1261/CS/136")
    expect(subjects?.cacheControl).toContain("private")
    expect(subjects?.cacheControl).toContain("max-age=3600")
    expect(schedules?.cacheControl).toContain("max-age=300")
    expect(subjects!.upstreamTtlMs).toBeGreaterThan(schedules!.upstreamTtlMs)
  })

  it("rejects arbitrary endpoints, traversal, query strings, and malformed segments", () => {
    expect(resolveAllowedUwPath("")).toBeNull()
    expect(resolveAllowedUwPath("/")).toBeNull()
    expect(resolveAllowedUwPath("/ExamSchedules/1261")).toBeNull()
    expect(resolveAllowedUwPath("/Terms/1261")).toBeNull()
    expect(resolveAllowedUwPath("/Courses/abc/CS")).toBeNull()
    expect(resolveAllowedUwPath("/Courses/1261/CS/extra")).toBeNull()
    expect(resolveAllowedUwPath("/Courses/1261/CS?foo=bar")).toBeNull()
    expect(resolveAllowedUwPath("/Courses/1261/..%2FSubjects")).toBeNull()
    expect(resolveAllowedUwPath("/../Terms")).toBeNull()
    expect(resolveAllowedUwPath("//Terms")).toBeNull()
    expect(resolveAllowedUwPath("/ClassSchedules/1261/CS/136/extra")).toBeNull()
  })
})

describe("normalizeProxyBase", () => {
  it("strips trailing slashes and treats empty strings as unset", () => {
    expect(normalizeProxyBase(undefined)).toBeNull()
    expect(normalizeProxyBase("   ")).toBeNull()
    expect(normalizeProxyBase("/api/uw/")).toBe("/api/uw")
    expect(normalizeProxyBase("https://example.vercel.app/api/uw///")).toBe(
      "https://example.vercel.app/api/uw",
    )
  })
})
