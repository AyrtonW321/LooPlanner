import { captureException, init, setUser, type ErrorEvent } from "@sentry/react"

export function startSentry(opts: {
  dsn: string
  environment: string
  release: string
  tracesSampleRate: number
  beforeSend: (event: ErrorEvent) => ErrorEvent
}): void {
  init({
    dsn: opts.dsn,
    environment: opts.environment,
    release: opts.release,
    tracesSampleRate: opts.tracesSampleRate,
    beforeSend: opts.beforeSend,
  })
}

export function captureSentryError(error: unknown, componentStack?: string): void {
  captureException(error, componentStack ? { extra: { componentStack } } : undefined)
}

export function setSentryUser(id: string | null): void {
  setUser(id ? { id } : null)
}
