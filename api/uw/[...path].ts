import { resolveAllowedUwPath } from "../../src/lib/catalog/uwProxyPath"
import {
  checkUserRateLimit,
  getCachedUpstream,
  isEmulatorAuthAllowed,
  NOT_FOUND_CACHE_TTL_MS,
  setCachedUpstream,
  type CachedUpstreamEntry,
  type RateBucket,
} from "../../src/lib/catalog/uwProxyGuard"
import { verifyFirebaseAppCheckToken, verifyFirebaseIdToken } from "../_lib/firebaseJwt"

const UW_API_BASE = "https://openapi.data.uwaterloo.ca/v3"
const UPSTREAM_TIMEOUT_MS = 10_000

const upstreamCache = new Map<string, CachedUpstreamEntry>()
// Note: serverless instances do not share memory, so per-uid rate limiting is best-effort per instance.
const rateBuckets = new Map<string, RateBucket>()

function jsonResponse(body: unknown, status: number, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...extraHeaders,
    },
  })
}

function bearerToken(request: Request): string | null {
  const auth = request.headers.get("authorization") ?? ""
  const match = auth.match(/^Bearer\s+(.+)$/i)
  return match ? match[1].trim() : null
}

function isTimeoutError(err: unknown): boolean {
  return err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const rawSubpath = url.pathname.replace(/^\/api\/uw/, "")
  const allowed = resolveAllowedUwPath(url.search ? `${rawSubpath}${url.search}` : rawSubpath)
  if (!allowed) {
    return jsonResponse({ error: "Path not allowed." }, 400)
  }

  const vercelEnv = process.env.VERCEL_ENV
  const emulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST
  const emulatorAllowed = isEmulatorAuthAllowed(emulatorHost, vercelEnv)
  const projectId = (process.env.FIREBASE_PROJECT_ID ?? process.env.VITE_FIREBASE_PROJECT_ID ?? "").trim()
  const projectNumber = (process.env.FIREBASE_PROJECT_NUMBER ?? "").trim()
  const enforceAppCheck = !emulatorAllowed && process.env.UW_PROXY_ENFORCE_APP_CHECK !== "false"
  const apiKey = process.env.UWATERLOO_API_KEY?.trim() ?? ""

  // Fail loudly in server logs (500, generic response body) when required env vars are missing.
  if (!emulatorAllowed && !projectId) {
    console.error("[uw-proxy] Server misconfigured: missing FIREBASE_PROJECT_ID.")
    return jsonResponse({ error: "Server configuration error." }, 500)
  }
  if (enforceAppCheck && !projectNumber) {
    console.error("[uw-proxy] Server misconfigured: missing FIREBASE_PROJECT_NUMBER.")
    return jsonResponse({ error: "Server configuration error." }, 500)
  }
  if (!apiKey) {
    console.error("[uw-proxy] Server misconfigured: missing UWATERLOO_API_KEY.")
    return jsonResponse({ error: "Server configuration error." }, 500)
  }

  const idToken = bearerToken(request)
  if (!idToken) {
    return jsonResponse({ error: "Sign in required." }, 401)
  }
  const verified = await verifyFirebaseIdToken(idToken, projectId, emulatorHost, vercelEnv).catch(
    () => ({ ok: false as const }),
  )
  if (!verified.ok) {
    return jsonResponse({ error: "Invalid auth token." }, 401)
  }

  if (enforceAppCheck) {
    const appCheckToken = request.headers.get("x-firebase-appcheck")?.trim()
    if (!appCheckToken) {
      return jsonResponse({ error: "App Check token required." }, 401)
    }
    const appCheckOk = await verifyFirebaseAppCheckToken(appCheckToken, projectNumber).catch(() => false)
    if (!appCheckOk) {
      return jsonResponse({ error: "Invalid App Check token." }, 401)
    }
  }

  const now = Date.now()
  const rate = checkUserRateLimit(rateBuckets, verified.uid, now)
  if (!rate.allowed) {
    return jsonResponse(
      { error: "Too many requests. Please try again shortly." },
      429,
      { "Retry-After": String(rate.retryAfterSeconds) },
    )
  }

  const cached = getCachedUpstream(upstreamCache, allowed.path, now)
  if (cached) {
    const headers: Record<string, string> = { "Content-Type": cached.contentType }
    if (cached.status === 200) headers["Cache-Control"] = allowed.cacheControl
    return new Response(cached.body, { status: cached.status, headers })
  }

  let upstream: Response
  try {
    upstream = await fetch(`${UW_API_BASE}${allowed.path}`, {
      headers: {
        "X-API-KEY": apiKey,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    })
  } catch (err) {
    const timedOut = isTimeoutError(err)
    console.error(
      `[uw-proxy] Upstream ${timedOut ? "timeout" : "error"} for ${allowed.path}:`,
      err instanceof Error ? err.message : err,
    )
    return jsonResponse(
      { error: timedOut ? "Catalog service timed out." : "Catalog service unavailable." },
      timedOut ? 504 : 502,
    )
  }

  if (upstream.ok) {
    const text = await upstream.text()
    const contentType = upstream.headers.get("content-type") ?? "application/json; charset=utf-8"
    setCachedUpstream(
      upstreamCache,
      allowed.path,
      { status: 200, body: text, contentType, expiresAt: now + allowed.upstreamTtlMs },
      now,
    )
    return new Response(text, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": allowed.cacheControl,
      },
    })
  }

  // Never forward raw upstream error bodies to the client; cache 404s briefly.
  if (upstream.status === 404) {
    const body = JSON.stringify({ error: "Not found." })
    setCachedUpstream(
      upstreamCache,
      allowed.path,
      {
        status: 404,
        body,
        contentType: "application/json; charset=utf-8",
        expiresAt: now + NOT_FOUND_CACHE_TTL_MS,
      },
      now,
    )
    return new Response(body, {
      status: 404,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    })
  }

  console.error(`[uw-proxy] Upstream returned ${upstream.status} for ${allowed.path}`)
  if (upstream.status === 429) {
    return jsonResponse({ error: "Catalog service is busy. Try again shortly." }, 429)
  }
  return jsonResponse({ error: "Catalog service request failed." }, 502)
}
