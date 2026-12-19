import type { webcrypto } from "node:crypto"
import {
  canForceJwksRefresh,
  isEmulatorAuthAllowed,
} from "../../src/lib/catalog/uwProxyGuard"

const AUTH_JWKS_URL =
  "https://www.googleapis.com/robot/v1/metadata/jwk/securetoken@system.gserviceaccount.com"
const APP_CHECK_JWKS_URL = "https://firebaseappcheck.googleapis.com/v1/jwks"

type Jwk = webcrypto.JsonWebKey & { kid?: string }
type CachedJwks = { keys: Jwk[]; expiresAt: number }

const jwksCache = new Map<string, CachedJwks>()
const lastForcedRefresh = new Map<string, number>()

/** Clear internal JWKS caches (used by tests). */
export function resetJwksCacheForTests(): void {
  jwksCache.clear()
  lastForcedRefresh.clear()
}

function base64UrlToBytes(input: string): Uint8Array<ArrayBuffer> {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (input.length % 4)) % 4)
  const binary = atob(padded)
  const buffer = new ArrayBuffer(binary.length)
  const out = new Uint8Array(buffer)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

function decodeJsonPart<T>(part: string): T | null {
  try {
    const text = new TextDecoder().decode(base64UrlToBytes(part))
    return JSON.parse(text) as T
  } catch {
    return null
  }
}

function parseMaxAge(header: string | null): number {
  const match = header?.match(/max-age=(\d+)/i)
  const secs = match ? Number(match[1]) : 3600
  return Number.isFinite(secs) && secs > 60 ? secs : 3600
}

async function fetchJwks(url: string, forceRefresh = false): Promise<Jwk[]> {
  const now = Date.now()
  const cached = jwksCache.get(url)
  if (!forceRefresh && cached && cached.expiresAt > now) return cached.keys

  const res = await fetch(url)
  if (!res.ok) throw new Error(`JWKS fetch failed (${res.status})`)
  const body = (await res.json()) as { keys?: Jwk[] }
  const keys = body.keys ?? []
  const ttlMs = parseMaxAge(res.headers.get("cache-control")) * 1000
  jwksCache.set(url, { keys, expiresAt: now + ttlMs })
  return keys
}

async function findJwkWithRotation(url: string, kid: string): Promise<Jwk | undefined> {
  const keys = await fetchJwks(url, false)
  const hit = keys.find((k) => k.kid === kid)
  if (hit) return hit

  // Key rotation: if the kid isn't in cache, refetch once (at most once per minute).
  const now = Date.now()
  if (!canForceJwksRefresh(lastForcedRefresh.get(url), now)) return undefined
  lastForcedRefresh.set(url, now)
  const refreshed = await fetchJwks(url, true)
  return refreshed.find((k) => k.kid === kid)
}

type JwtHeader = { alg?: string; kid?: string }
type JwtPayload = {
  iss?: string
  aud?: string | string[]
  sub?: string
  exp?: number
  iat?: number
}

async function verifyRs256Jwt(
  token: string,
  jwksUrl: string,
  validateClaims: (payload: JwtPayload) => boolean,
): Promise<{ ok: true; sub: string } | { ok: false }> {
  const parts = token.split(".")
  if (parts.length !== 3) return { ok: false }
  const [headerPart, payloadPart, sigPart] = parts

  const header = decodeJsonPart<JwtHeader>(headerPart)
  const payload = decodeJsonPart<JwtPayload>(payloadPart)
  if (!header || !payload) return { ok: false }
  if (header.alg !== "RS256" || !header.kid) return { ok: false }

  const nowSec = Math.floor(Date.now() / 1000)
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) return { ok: false }
  if (typeof payload.sub !== "string" || !payload.sub) return { ok: false }
  if (!validateClaims(payload)) return { ok: false }

  const jwk = await findJwkWithRotation(jwksUrl, header.kid)
  if (!jwk) return { ok: false }

  const cryptoKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  )
  const signingInput = new TextEncoder().encode(`${headerPart}.${payloadPart}`)
  const signature = base64UrlToBytes(sigPart)
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", cryptoKey, signature, signingInput)
  return valid ? { ok: true, sub: payload.sub } : { ok: false }
}

export type VerifiedAuth = { ok: true; uid: string } | { ok: false }

/**
 * Verify a Firebase Auth ID token. In local emulator mode (when
 * FIREBASE_AUTH_EMULATOR_HOST is set AND VERCEL_ENV is not "production"),
 * accepts unsigned emulator tokens issued for `demo-uw-planner`.
 * In production, emulator mode is always ignored and a valid RS256 Google
 * signature is strictly required. Does not require `email_verified` so GitHub
 * sign-in users keep working.
 */
export async function verifyFirebaseIdToken(
  token: string,
  projectId: string,
  emulatorHost?: string,
  vercelEnv: string | undefined = process.env.VERCEL_ENV,
): Promise<VerifiedAuth> {
  if (isEmulatorAuthAllowed(emulatorHost, vercelEnv)) {
    const parts = token.split(".")
    if (parts.length !== 3) return { ok: false }
    const header = decodeJsonPart<JwtHeader>(parts[0])
    const payload = decodeJsonPart<JwtPayload>(parts[1])
    if (!header || !payload || header.alg !== "none") return { ok: false }
    const nowSec = Math.floor(Date.now() / 1000)
    const valid =
      payload.aud === "demo-uw-planner" &&
      typeof payload.sub === "string" &&
      payload.sub.length > 0 &&
      typeof payload.exp === "number" &&
      payload.exp > nowSec
    return valid ? { ok: true, uid: payload.sub! } : { ok: false }
  }

  if (!projectId) return { ok: false }
  const res = await verifyRs256Jwt(
    token,
    AUTH_JWKS_URL,
    (p) => p.iss === `https://securetoken.google.com/${projectId}` && p.aud === projectId,
  )
  return res.ok ? { ok: true, uid: res.sub } : { ok: false }
}

/** Verify a Firebase App Check JWT against Firebase's public JWKS. */
export async function verifyFirebaseAppCheckToken(
  token: string,
  projectNumber: string,
): Promise<boolean> {
  if (!projectNumber) return false
  const expectedProject = `projects/${projectNumber}`
  const res = await verifyRs256Jwt(token, APP_CHECK_JWKS_URL, (p) => {
    const audList = Array.isArray(p.aud) ? p.aud : p.aud ? [p.aud] : []
    return (
      p.iss === `https://firebaseappcheck.googleapis.com/${projectNumber}` &&
      audList.includes(expectedProject)
    )
  })
  return res.ok
}
