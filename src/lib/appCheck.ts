import { errorCode, errorMessage } from "./errors"

export type AppCheckEnv = {
  useEmulator?: string | boolean
  siteKey?: string
  debugToken?: string
  /** Only honor debugToken in Vite dev mode; never allow it in production builds. */
  isDev?: boolean
}

export type AppCheckConfig = {
  enabled: boolean
  siteKey: string | null
  debugToken: boolean | string | null
  useLimitedUseTokens: boolean
}

/**
 * Decide whether Firebase App Check should initialise in this environment.
 * Disabled in emulator mode or when no reCAPTCHA Enterprise site key is set,
 * so local runs and CI keep working with zero setup.
 */
export function resolveAppCheckConfig(env: AppCheckEnv): AppCheckConfig {
  const emulator = env.useEmulator === true || env.useEmulator === "true"
  const siteKey = env.siteKey?.trim() || null
  const rawDebug = env.isDev ? env.debugToken?.trim() || "" : ""
  const debugToken = rawDebug === "" ? null : rawDebug === "true" ? true : rawDebug

  if (emulator || !siteKey) {
    return {
      enabled: false,
      siteKey: null,
      debugToken: null,
      useLimitedUseTokens: false,
    }
  }

  return {
    enabled: true,
    siteKey,
    debugToken,
    useLimitedUseTokens: true,
  }
}

const APP_CHECK_MESSAGE_RE =
  /app[\s-]?check|recaptcha|attestation|token.*(invalid|rejected|missing|expired)/i

/** Detect errors caused by a rejected, missing, or blocked App Check token. */
export function isAppCheckError(err: unknown): boolean {
  const code = errorCode(err)?.toLowerCase() ?? ""
  if (code.startsWith("appcheck/") || code.includes("app-check") || code.includes("app_check")) {
    return true
  }
  const msg = errorMessage(err, "")
  return APP_CHECK_MESSAGE_RE.test(msg)
}

export const APP_CHECK_ADVISOR_ERROR =
  "Security verification failed (App Check rejected this request). Try disabling ad or script blockers for reCAPTCHA, refreshing the page, and asking again."

/** Plain-language advisor error text with a clear message for App Check failures. */
export function advisorErrorMessage(
  err: unknown,
  fallback = "The advisor is unavailable right now.",
): string {
  if (isAppCheckError(err)) return APP_CHECK_ADVISOR_ERROR
  return errorMessage(err, fallback)
}
