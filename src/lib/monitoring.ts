import type { ErrorEvent } from "@sentry/react"

export type MonitoringEnv = {
  dsn?: string
  useEmulator?: string | boolean
  environment?: string
  release?: string
}

export type MonitoringConfig = {
  enabled: boolean
  dsn: string | null
  environment: string
  release: string
  tracesSampleRate: number
}

const DEFAULT_TRACES_SAMPLE_RATE = 0.1

/** Decide whether Sentry error reporting should run in this environment. */
export function resolveMonitoringConfig(env: MonitoringEnv): MonitoringConfig {
  const emulator = env.useEmulator === true || env.useEmulator === "true"
  const dsn = env.dsn?.trim() || null
  const environment = env.environment?.trim() || "production"
  const release = env.release?.trim() || "uw-course-planner@0.0.0"

  if (emulator || !dsn) {
    return {
      enabled: false,
      dsn: null,
      environment,
      release,
      tracesSampleRate: DEFAULT_TRACES_SAMPLE_RATE,
    }
  }

  return {
    enabled: true,
    dsn,
    environment,
    release,
    tracesSampleRate: DEFAULT_TRACES_SAMPLE_RATE,
  }
}

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
const SENSITIVE_KEY_RE =
  /^(email|e-mail|display_?name|full_?name|first_?name|last_?name|user_?name|password|passwd|token|authorization|cookie|cookies|grade|grades|degree_?plan|course_?plan|completed|timetable|coop_?plan|saved_?schedules|advisor|transcript|request_?body|body)$/i
const SENSITIVE_HEADER_RE = /^(authorization|cookie|set-cookie|x-firebase-appcheck|x-api-key)$/i

function redactEmails(value: string): string {
  return value.replace(EMAIL_RE, "[redacted-email]")
}

function scrubValue(value: unknown, stripPlainName: boolean, depth = 0): unknown {
  if (depth > 8 || value == null) return value
  if (typeof value === "string") return redactEmails(value)
  if (Array.isArray(value)) {
    return value.map((item) => scrubValue(item, stripPlainName, depth + 1))
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_RE.test(key)) continue
      if (stripPlainName && key.toLowerCase() === "name") continue
      out[key] = scrubValue(val, stripPlainName, depth + 1)
    }
    return out
  }
  return value
}

/**
 * Pure privacy scrubber for Sentry events.
 * - Strips email, name, grades, course plan, and request bodies.
 * - Retains at most `user.id` (which is already SHA-256 hashed before setting).
 */
export function scrub<T extends ErrorEvent>(event: T): T {
  const copy: ErrorEvent = { ...event }

  if (copy.message) {
    copy.message = redactEmails(copy.message)
  }

  if (copy.user) {
    copy.user = typeof copy.user.id === "string" && copy.user.id ? { id: copy.user.id } : undefined
  }

  if (copy.request) {
    const req = { ...copy.request }
    delete req.data
    delete req.cookies
    if (req.headers && typeof req.headers === "object") {
      const cleanHeaders: Record<string, string> = {}
      for (const [k, v] of Object.entries(req.headers)) {
        if (!SENSITIVE_HEADER_RE.test(k)) {
          cleanHeaders[k] = typeof v === "string" ? redactEmails(v) : String(v)
        }
      }
      req.headers = cleanHeaders
    }
    if (typeof req.url === "string") req.url = redactEmails(req.url)
    if (typeof req.query_string === "string") req.query_string = redactEmails(req.query_string)
    copy.request = req
  }

  if (copy.extra) {
    copy.extra = scrubValue(copy.extra, true) as Record<string, unknown>
  }

  if (copy.tags) {
    copy.tags = scrubValue(copy.tags, true) as ErrorEvent["tags"]
  }

  if (copy.contexts) {
    copy.contexts = scrubValue(copy.contexts, false) as ErrorEvent["contexts"]
  }

  if (copy.breadcrumbs) {
    copy.breadcrumbs = copy.breadcrumbs.map((crumb) => ({
      ...crumb,
      message: crumb.message ? redactEmails(crumb.message) : crumb.message,
      data: crumb.data ? (scrubValue(crumb.data, true) as Record<string, unknown>) : crumb.data,
    }))
  }

  if (copy.exception?.values) {
    copy.exception = {
      ...copy.exception,
      values: copy.exception.values.map((ex) => ({
        ...ex,
        value: ex.value ? redactEmails(ex.value) : ex.value,
      })),
    }
  }

  return copy as T
}

/** One-way SHA-256 hex digest of a Firebase UID so raw user IDs never leave the browser. */
export async function hashUserId(uid: string): Promise<string> {
  const bytes = new TextEncoder().encode(uid)
  const digest = await crypto.subtle.digest("SHA-256", bytes)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("")
}

type SentryClient = typeof import("./sentryClient")
type PendingError = { error: unknown; componentStack?: string }

let sentryClient: SentryClient | null = null
let sentryPromise: Promise<SentryClient | null> | null = null
let pendingUserHash: string | null = null
const pendingErrors: PendingError[] = []

function currentConfig(): MonitoringConfig {
  return resolveMonitoringConfig({
    dsn: import.meta.env.VITE_SENTRY_DSN as string | undefined,
    useEmulator: import.meta.env.VITE_USE_EMULATOR as string | undefined,
    environment:
      (import.meta.env.VITE_SENTRY_ENVIRONMENT as string | undefined) || import.meta.env.MODE,
    release: import.meta.env.VITE_APP_RELEASE as string | undefined,
  })
}

async function loadSentry(config: MonitoringConfig): Promise<SentryClient | null> {
  if (!config.enabled || !config.dsn) return null
  if (sentryClient) return sentryClient
  if (!sentryPromise) {
    sentryPromise = import("./sentryClient")
      .then((client) => {
        client.startSentry({
          dsn: config.dsn!,
          environment: config.environment,
          release: config.release,
          tracesSampleRate: config.tracesSampleRate,
          beforeSend: (event) => scrub(event),
        })
        if (pendingUserHash) {
          client.setSentryUser(pendingUserHash)
        }
        sentryClient = client
        while (pendingErrors.length > 0) {
          const next = pendingErrors.shift()!
          client.captureSentryError(next.error, next.componentStack)
        }
        return client
      })
      .catch(() => null)
  }
  return sentryPromise
}

/**
 * Initialise lazy Sentry reporting after first paint when `VITE_SENTRY_DSN` is set
 * and not in emulator mode. Also buffers any early uncaught errors/rejections until
 * the Sentry chunk finishes loading.
 */
export function initMonitoring(): void {
  const config = currentConfig()
  if (!config.enabled) return

  const onEarlyError = (ev: ErrorEvent | globalThis.ErrorEvent) => {
    if (!sentryClient && "error" in ev && ev.error) {
      pendingErrors.push({ error: ev.error })
    }
  }
  const onEarlyRejection = (ev: PromiseRejectionEvent) => {
    if (!sentryClient) {
      pendingErrors.push({ error: ev.reason })
    }
  }

  window.addEventListener("error", onEarlyError as EventListener)
  window.addEventListener("unhandledrejection", onEarlyRejection)

  const boot = () => {
    void loadSentry(config).finally(() => {
      window.removeEventListener("error", onEarlyError as EventListener)
      window.removeEventListener("unhandledrejection", onEarlyRejection)
    })
  }

  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(boot)
  } else {
    window.setTimeout(boot, 0)
  }
}

/** Report a caught React ErrorBoundary error or manual error (no-op when disabled). */
export function reportError(error: unknown, componentStack?: string): void {
  const config = currentConfig()
  if (!config.enabled) return
  if (sentryClient) {
    sentryClient.captureSentryError(error, componentStack)
    return
  }
  pendingErrors.push({ error, componentStack })
  void loadSentry(config)
}

/** Associate a SHA-256 hashed Firebase UID with future Sentry events (never email/name). */
export function setMonitoringUser(uid: string | null): void {
  const config = currentConfig()
  if (!config.enabled) return
  if (!uid) {
    pendingUserHash = null
    sentryClient?.setSentryUser(null)
    return
  }
  void hashUserId(uid).then((hashed) => {
    pendingUserHash = hashed
    sentryClient?.setSentryUser(hashed)
  })
}
