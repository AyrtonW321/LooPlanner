/**
 * University of Waterloo Open Data API (v3) client via same-origin/serverless proxy.
 * ----------------------------------------------------------------------------------
 * Calls the configured proxy base URL (`VITE_UW_PROXY_URL`, e.g. `/api/uw` on Vercel),
 * which holds `UWATERLOO_API_KEY` server-side and forwards only allowlisted GET paths.
 * Each request attaches the signed-in user's Firebase ID token and (when App Check is
 * enabled) a Firebase App Check token.
 *
 * When `VITE_UW_PROXY_URL` is omitted (local dev without proxy or CI), `hasUwApi()`
 * returns false and `catalog.ts` falls back to the bundled mock catalog.
 */

import { getToken } from "firebase/app-check"
import { appCheck, auth } from "../firebase"
import { normalizeProxyBase } from "./uwProxyPath"

const PROXY_BASE = normalizeProxyBase(import.meta.env.VITE_UW_PROXY_URL as string | undefined)

/** True when a UW proxy URL is configured, so callers can fall back to mock data. */
export function hasUwApi(): boolean {
  return Boolean(PROXY_BASE)
}

export class UwApiError extends Error {
  status?: number
  constructor(message: string, status?: number) {
    super(message)
    this.name = "UwApiError"
    this.status = status
  }
}

async function request<T>(path: string): Promise<T> {
  if (!PROXY_BASE) {
    throw new UwApiError(
      "Missing VITE_UW_PROXY_URL. Set the UW proxy URL (e.g. /api/uw) to load live catalog data."
    )
  }

  await auth.authStateReady()
  const user = auth.currentUser
  if (!user) {
    throw new UwApiError("Sign in required to load live catalog data.", 401)
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
    Authorization: `Bearer ${await user.getIdToken()}`,
  }

  if (appCheck) {
    const tokenResult = await getToken(appCheck, false)
    headers["X-Firebase-AppCheck"] = tokenResult.token
  }

  const res = await fetch(`${PROXY_BASE}${path}`, { headers })

  if (!res.ok) {
    let detail = ""
    try {
      const body = await res.json()
      detail = body?.Message ?? body?.error ?? ""
    } catch {
      /* ignore */
    }
    throw new UwApiError(
      `UW API ${res.status} on ${path}${detail ? `: ${detail}` : ""}`,
      res.status
    )
  }

  return res.json() as Promise<T>
}

// --- Raw v3 response shapes (only the fields we use) ---

export interface UwTerm {
  termCode: string
  name: string
  nameShort?: string
  associatedAcademicYear?: number
  termBeginDate?: string
  termEndDate?: string
  sortDate?: string
}

export interface UwSubject {
  code: string
  name?: string
  descriptionAbbreviated?: string
  description?: string
  associatedAcademicGroupCode?: string
}

export interface UwCourse {
  courseId: string
  courseOfferNumber: number
  termCode: string
  termName?: string
  subjectCode: string
  catalogNumber: string
  title: string
  descriptionAbbreviated?: string
  description?: string
  requirementsDescription?: string | null
  gradingBasis?: string
  courseComponentCode?: string
}

export interface UwScheduleMeeting {
  scheduleStartDate?: string
  scheduleEndDate?: string
  classMeetingStartTime?: string
  classMeetingEndTime?: string
  classMeetingDayPatternCode?: string
  classMeetingWeekPatternCode?: string
  locationName?: string
}

export interface UwScheduleInstructor {
  instructorRole?: string
  instructorFirstName?: string
  instructorLastName?: string
}

export interface UwClassSchedule {
  courseId: string
  courseOfferNumber: number
  termCode: string
  classSection?: string
  classNumber: number
  courseComponent?: string
  maxEnrollmentCapacity?: number
  enrolledStudents?: number
  scheduleData?: UwScheduleMeeting[]
  instructorData?: UwScheduleInstructor[]
}

// --- Endpoints ---

export function getTerms() {
  return request<UwTerm[]>("/Terms")
}

export function getCurrentTerm() {
  return request<UwTerm>("/Terms/current")
}

export function getSubjects() {
  return request<UwSubject[]>("/Subjects")
}

/** All courses offered in a term (large payload — cache it). */
export function getCoursesByTerm(termCode: string) {
  return request<UwCourse[]>(`/Courses/${termCode}`)
}

export function getCoursesBySubject(termCode: string, subject: string) {
  return request<UwCourse[]>(`/Courses/${termCode}/${subject}`)
}

/** Sections + meeting times for one course in a term. */
export function getClassSchedules(
  termCode: string,
  subject: string,
  catalogNumber: string
) {
  return request<UwClassSchedule[]>(
    `/ClassSchedules/${termCode}/${subject}/${catalogNumber}`
  )
}
