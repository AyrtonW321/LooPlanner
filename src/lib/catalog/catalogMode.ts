import { UwApiError } from "./uwapi"

/**
 * Show a visible sample-data banner whenever a production build runs without
 * the live UW Open Data proxy configured.
 */
export function shouldShowSampleDataBanner({
  isProd,
  useApi,
}: {
  isProd: boolean
  useApi: boolean
}): boolean {
  return isProd && !useApi
}

/**
 * True only when a class-schedule lookup returned HTTP 404 (no sections
 * published for this course in this term). Auth, App Check, quota, and
 * network errors return false so they surface instead of silently hiding.
 */
export function isScheduleNotFoundError(err: unknown): boolean {
  return err instanceof UwApiError && err.status === 404
}
