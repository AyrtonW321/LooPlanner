/** Maximum cached upstream responses held per serverless instance. */
export const MAX_UPSTREAM_CACHE_ENTRIES = 500

/** Cache duration for upstream 404s so repeated invalid course codes don't burn the UW API key. */
export const NOT_FOUND_CACHE_TTL_MS = 5 * 60 * 1000

/** Per-uid request limit per window (best-effort in-memory per serverless instance). */
export const PROXY_RATE_LIMIT = 60

/** Sliding/fixed window duration for per-uid rate limiting (1 minute). */
export const PROXY_RATE_WINDOW_MS = 60 * 1000

/** Minimum interval between forced JWKS refetches on unknown `kid` (1 minute). */
export const JWKS_KID_REFRESH_COOLDOWN_MS = 60 * 1000

/**
 * Emulator auth bypass (unsigned `alg: none` tokens + skipped App Check) is
 * allowed ONLY when an emulator host is explicitly configured AND Vercel is
 * NOT running in production.
 */
export function isEmulatorAuthAllowed(
  emulatorHost: string | undefined,
  vercelEnv: string | undefined,
): boolean {
  if (!emulatorHost?.trim()) return false
  return vercelEnv?.trim().toLowerCase() !== "production"
}

export type RateBucket = { count: number; resetAt: number }

export type RateLimitDecision =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number }

/**
 * Best-effort per-uid rate limiter held in a per-instance Map.
 * Note: serverless instances do not share memory, so this is a best-effort guard
 * per warm instance rather than a global distributed quota.
 */
export function checkUserRateLimit(
  buckets: Map<string, RateBucket>,
  uid: string,
  nowMs = Date.now(),
  limit = PROXY_RATE_LIMIT,
  windowMs = PROXY_RATE_WINDOW_MS,
): RateLimitDecision {
  // Prune stale buckets opportunistically so the map stays small on long-lived instances.
  if (buckets.size > 500) {
    for (const [key, b] of buckets) {
      if (b.resetAt <= nowMs) buckets.delete(key)
    }
  }

  const existing = buckets.get(uid)
  if (!existing || existing.resetAt <= nowMs) {
    buckets.set(uid, { count: 1, resetAt: nowMs + windowMs })
    return { allowed: true }
  }

  if (existing.count >= limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - nowMs) / 1000))
    return { allowed: false, retryAfterSeconds }
  }

  existing.count += 1
  return { allowed: true }
}

export type CachedUpstreamEntry = {
  status: number
  body: string
  contentType: string
  expiresAt: number
}

/** Read a non-expired entry from the bounded cache (deletes expired hits). */
export function getCachedUpstream(
  cache: Map<string, CachedUpstreamEntry>,
  key: string,
  nowMs = Date.now(),
): CachedUpstreamEntry | null {
  const entry = cache.get(key)
  if (!entry) return null
  if (entry.expiresAt <= nowMs) {
    cache.delete(key)
    return null
  }
  return entry
}

/**
 * Insert into a bounded TTL cache. Drops expired entries first, then evicts
 * oldest entries (Map insertion order) until size is below `maxEntries`.
 */
export function setCachedUpstream(
  cache: Map<string, CachedUpstreamEntry>,
  key: string,
  entry: CachedUpstreamEntry,
  nowMs = Date.now(),
  maxEntries = MAX_UPSTREAM_CACHE_ENTRIES,
): void {
  if (cache.has(key)) {
    cache.delete(key)
  } else if (cache.size >= maxEntries) {
    for (const [k, v] of cache) {
      if (v.expiresAt <= nowMs) cache.delete(k)
    }
    while (cache.size >= maxEntries) {
      const oldestKey = cache.keys().next().value
      if (oldestKey === undefined) break
      cache.delete(oldestKey)
    }
  }
  cache.set(key, entry)
}

/** True when enough time has elapsed since the last forced JWKS refetch on an unknown `kid`. */
export function canForceJwksRefresh(
  lastForcedAtMs: number | undefined,
  nowMs = Date.now(),
  cooldownMs = JWKS_KID_REFRESH_COOLDOWN_MS,
): boolean {
  if (lastForcedAtMs === undefined) return true
  return nowMs - lastForcedAtMs >= cooldownMs
}
