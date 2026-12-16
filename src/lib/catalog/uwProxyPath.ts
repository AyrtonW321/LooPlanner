export type AllowedUwPath = {
  /** Normalized UW Open Data API v3 path, always starting with "/". */
  path: string
  /** HTTP Cache-Control header value for this endpoint class (private so shared CDNs never bypass auth). */
  cacheControl: string
  /** Server-side in-memory upstream cache TTL in milliseconds (checked only after auth + App Check pass). */
  upstreamTtlMs: number
}

const CATALOG_CACHE = "private, max-age=3600, stale-while-revalidate=3600"
const SCHEDULE_CACHE = "private, max-age=300, stale-while-revalidate=600"
const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

const RULES: { pattern: RegExp; cacheControl: string; upstreamTtlMs: number }[] = [
  { pattern: /^\/Terms$/, cacheControl: CATALOG_CACHE, upstreamTtlMs: DAY_MS },
  { pattern: /^\/Terms\/current$/, cacheControl: CATALOG_CACHE, upstreamTtlMs: DAY_MS },
  { pattern: /^\/Subjects$/, cacheControl: CATALOG_CACHE, upstreamTtlMs: DAY_MS },
  { pattern: /^\/Courses\/[0-9]{4}$/, cacheControl: CATALOG_CACHE, upstreamTtlMs: DAY_MS },
  { pattern: /^\/Courses\/[0-9]{4}\/[A-Za-z0-9_-]{1,12}$/, cacheControl: CATALOG_CACHE, upstreamTtlMs: DAY_MS },
  {
    pattern: /^\/ClassSchedules\/[0-9]{4}\/[A-Za-z0-9_-]{1,12}\/[A-Za-z0-9]{1,10}$/,
    cacheControl: SCHEDULE_CACHE,
    upstreamTtlMs: 30 * 60 * 1000,
  },
]

/**
 * Validate and normalize a proxied path against the strict UW Open Data v3 allowlist.
 * Returns null for anything outside the endpoints this app actually uses (including
 * query strings, path traversal, double slashes, or encoded slashes).
 */
export function resolveAllowedUwPath(rawPath: string): AllowedUwPath | null {
  if (!rawPath || rawPath.includes("?") || rawPath.includes("#") || rawPath.includes("\\")) {
    return null
  }
  if (/%2f|%5c|\.\./i.test(rawPath)) {
    return null
  }

  let decoded: string
  try {
    decoded = decodeURIComponent(rawPath)
  } catch {
    return null
  }

  if (decoded.includes("..") || decoded.includes("//") || decoded.includes("\\")) {
    return null
  }

  const normalized = decoded.startsWith("/") ? decoded : `/${decoded}`
  for (const rule of RULES) {
    if (rule.pattern.test(normalized)) {
      return {
        path: normalized,
        cacheControl: rule.cacheControl,
        upstreamTtlMs: rule.upstreamTtlMs,
      }
    }
  }

  return null
}

/** Normalize a configured proxy base URL (e.g. "/api/uw/" -> "/api/uw"). */
export function normalizeProxyBase(raw: string | undefined): string | null {
  const trimmed = raw?.trim()
  if (!trimmed) return null
  return trimmed.replace(/\/+$/, "")
}
