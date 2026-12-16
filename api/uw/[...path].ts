import { resolveAllowedUwPath } from "../../src/lib/catalog/uwProxyPath"
import { verifyFirebaseAppCheckToken, verifyFirebaseIdToken } from "../_lib/firebaseJwt"

const UW_API_BASE = "https://openapi.data.uwaterloo.ca/v3"

type CachedUpstream = { body: string; contentType: string; expiresAt: number }
const upstreamCache = new Map<string, CachedUpstream>()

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

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const rawSubpath = url.pathname.replace(/^\/api\/uw/, "")
  const allowed = resolveAllowedUwPath(url.search ? `${rawSubpath}${url.search}` : rawSubpath)
  if (!allowed) {
    return jsonResponse({ error: "Path not allowed." }, 400)
  }

  const emulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST
  const projectId = process.env.FIREBASE_PROJECT_ID ?? process.env.VITE_FIREBASE_PROJECT_ID ?? ""
  const projectNumber = process.env.FIREBASE_PROJECT_NUMBER ?? ""
  const enforceAppCheck = !emulatorHost && process.env.UW_PROXY_ENFORCE_APP_CHECK !== "false"

  const idToken = bearerToken(request)
  if (!idToken) {
    return jsonResponse({ error: "Sign in required." }, 401)
  }
  const authOk = await verifyFirebaseIdToken(idToken, projectId, emulatorHost).catch(() => false)
  if (!authOk) {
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
  const cached = upstreamCache.get(allowed.path)
  if (cached && cached.expiresAt > now) {
    return new Response(cached.body, {
      status: 200,
      headers: {
        "Content-Type": cached.contentType,
        "Cache-Control": allowed.cacheControl,
      },
    })
  }

  const apiKey = process.env.UWATERLOO_API_KEY?.trim()
  if (!apiKey) {
    return jsonResponse({ error: "UW Open Data API key is not configured on the server." }, 503)
  }

  const upstream = await fetch(`${UW_API_BASE}${allowed.path}`, {
    headers: {
      "X-API-KEY": apiKey,
      Accept: "application/json",
    },
  })

  const text = await upstream.text()
  const contentType = upstream.headers.get("content-type") ?? "application/json; charset=utf-8"
  const headers: Record<string, string> = { "Content-Type": contentType }
  if (upstream.ok) {
    headers["Cache-Control"] = allowed.cacheControl
    upstreamCache.set(allowed.path, {
      body: text,
      contentType,
      expiresAt: now + allowed.upstreamTtlMs,
    })
  }

  return new Response(text, { status: upstream.status, headers })
}
