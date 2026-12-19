import { describe, expect, it } from "vitest"
import {
  canForceJwksRefresh,
  checkUserRateLimit,
  getCachedUpstream,
  isEmulatorAuthAllowed,
  setCachedUpstream,
  type CachedUpstreamEntry,
  type RateBucket,
} from "./uwProxyGuard"

describe("isEmulatorAuthAllowed", () => {
  it("allows emulator mode only when host is set and VERCEL_ENV is not production", () => {
    expect(isEmulatorAuthAllowed("127.0.0.1:9099", undefined)).toBe(true)
    expect(isEmulatorAuthAllowed("127.0.0.1:9099", "development")).toBe(true)
    expect(isEmulatorAuthAllowed("127.0.0.1:9099", "preview")).toBe(true)
  })

  it("disables emulator mode in production even when FIREBASE_AUTH_EMULATOR_HOST is set", () => {
    expect(isEmulatorAuthAllowed("127.0.0.1:9099", "production")).toBe(false)
    expect(isEmulatorAuthAllowed("127.0.0.1:9099", " PRODUCTION ")).toBe(false)
    expect(isEmulatorAuthAllowed("", "development")).toBe(false)
    expect(isEmulatorAuthAllowed(undefined, undefined)).toBe(false)
  })
})

describe("checkUserRateLimit", () => {
  it("allows up to limit requests per window and returns Retry-After when exceeded", () => {
    const buckets = new Map<string, RateBucket>()
    const t0 = 1_000_000
    expect(checkUserRateLimit(buckets, "u1", t0, 2, 60_000)).toEqual({ allowed: true })
    expect(checkUserRateLimit(buckets, "u1", t0 + 10_000, 2, 60_000)).toEqual({ allowed: true })
    expect(checkUserRateLimit(buckets, "u1", t0 + 15_000, 2, 60_000)).toEqual({
      allowed: false,
      retryAfterSeconds: 45,
    })
    // Separate user is unaffected
    expect(checkUserRateLimit(buckets, "u2", t0 + 15_000, 2, 60_000)).toEqual({ allowed: true })
    // Window resets after expiry
    expect(checkUserRateLimit(buckets, "u1", t0 + 60_001, 2, 60_000)).toEqual({ allowed: true })
  })
})

describe("bounded upstream cache", () => {
  it("evicts expired and oldest entries when capacity is reached and caches 404s", () => {
    const cache = new Map<string, CachedUpstreamEntry>()
    const t0 = 10_000
    setCachedUpstream(cache, "/a", { status: 200, body: "a", contentType: "application/json", expiresAt: t0 + 5000 }, t0, 2)
    setCachedUpstream(cache, "/b", { status: 404, body: '{"error":"Not found."}', contentType: "application/json", expiresAt: t0 + 5000 }, t0, 2)
    expect(getCachedUpstream(cache, "/b", t0 + 1000)?.status).toBe(404)

    // Inserting /c evicts oldest (/a)
    setCachedUpstream(cache, "/c", { status: 200, body: "c", contentType: "application/json", expiresAt: t0 + 5000 }, t0 + 1000, 2)
    expect(cache.size).toBe(2)
    expect(getCachedUpstream(cache, "/a", t0 + 1000)).toBeNull()
    expect(getCachedUpstream(cache, "/b", t0 + 1000)?.status).toBe(404)
    expect(getCachedUpstream(cache, "/c", t0 + 1000)?.body).toBe("c")

    // Expired entry returns null and is removed
    expect(getCachedUpstream(cache, "/b", t0 + 6000)).toBeNull()
  })
})

describe("canForceJwksRefresh", () => {
  it("throttles forced refreshes to once per cooldown window", () => {
    expect(canForceJwksRefresh(undefined, 100_000, 60_000)).toBe(true)
    expect(canForceJwksRefresh(100_000, 130_000, 60_000)).toBe(false)
    expect(canForceJwksRefresh(100_000, 160_000, 60_000)).toBe(true)
  })
})
