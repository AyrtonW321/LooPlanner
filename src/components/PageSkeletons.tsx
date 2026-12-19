import { Skeleton } from "./ui/skeleton"
import { cardSurface, pageContainer } from "../lib/ui"

/** Full workspace shell skeleton for initial app/auth boot and /app route chunks. */
export function AppShellSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading workspace"
      className="flex min-h-screen bg-background dark:bg-void"
    >
      <aside className="hidden w-64 shrink-0 border-r border-border p-5 lg:flex lg:flex-col lg:gap-4">
        <Skeleton className="h-9 w-36" />
        <div className="mt-4 space-y-2">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-9 w-full rounded-lg" />
          ))}
        </div>
        <div className="mt-auto space-y-2">
          <Skeleton className="h-9 w-full rounded-lg" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-16 items-center justify-between border-b border-border px-4 sm:px-6 lg:px-8">
          <Skeleton className="h-5 w-40" />
          <div className="flex items-center gap-3">
            <Skeleton className="hidden h-9 w-48 rounded-lg sm:block" />
            <Skeleton className="size-9 rounded-lg" />
            <Skeleton className="size-9 rounded-full" />
          </div>
        </div>
        <div className={`${pageContainer} flex-1 space-y-6 py-8`}>
          <div className="space-y-2">
            <Skeleton className="h-8 w-52" />
            <Skeleton className="h-4 w-72" />
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className={`${cardSurface} space-y-3 p-5`}>
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-5 w-4/5" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Centered card skeleton for auth/onboarding/public route loading. */
export function CenteredCardSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="flex min-h-screen items-center justify-center bg-background p-4 dark:bg-void"
    >
      <div className={`${cardSurface} w-full max-w-md space-y-4 p-6`}>
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-64" />
        <div className="space-y-3 pt-2">
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
      </div>
    </div>
  )
}

/** Course catalog skeleton matching either card grid or table rows. */
export function CoursesListSkeleton({ listView }: { listView: boolean }) {
  if (listView) {
    return (
      <div role="status" aria-label="Loading courses" className="space-y-2">
        <Skeleton className="h-4 w-20" />
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className={`${cardSurface} flex items-center justify-between gap-4 rounded-lg px-3 py-3`}>
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Skeleton className="h-4 w-20 shrink-0" />
              <Skeleton className="h-4 w-2/3" />
            </div>
            <div className="flex shrink-0 gap-3">
              <Skeleton className="h-4 w-10" />
              <Skeleton className="h-4 w-10" />
              <Skeleton className="h-4 w-10" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  return (
    <div role="status" aria-label="Loading courses" className="space-y-3">
      <Skeleton className="h-4 w-20" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={`${cardSurface} space-y-3 p-5`}>
            <Skeleton className="h-6 w-20 rounded-md" />
            <Skeleton className="h-5 w-4/5" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <div className="flex justify-between pt-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-14" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Course detail page skeleton matching main column + sticky sidebar. */
export function CourseInfoSkeleton() {
  return (
    <div role="status" aria-label="Loading course" className="space-y-6">
      <Skeleton className="h-5 w-32" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_280px]">
        <div className="space-y-6">
          <div className={`${cardSurface} space-y-3 p-6`}>
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-48" />
          </div>
          <div className="space-y-3">
            <Skeleton className="h-5 w-28" />
            <div className={`${cardSurface} space-y-2.5 p-5`}>
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-64" />
            </div>
          </div>
        </div>
        <div className="space-y-6">
          <div className={`${cardSurface} space-y-3 p-5`}>
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
          <div className={`${cardSurface} space-y-3 p-5`}>
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-full" />
          </div>
        </div>
      </div>
    </div>
  )
}

/** Degree planner term-grid + My Degree aside skeleton. */
export function PlannerSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading planner"
      className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"
    >
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className={`${cardSurface} space-y-3 p-4`}>
              <div className="flex justify-between">
                <Skeleton className="h-5 w-20" />
                <Skeleton className="h-4 w-14" />
              </div>
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-5/6" />
              <Skeleton className="h-8 w-full rounded-lg" />
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-4">
        <div className={`${cardSurface} space-y-3 p-4`}>
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-full" />
        </div>
        <div className={`${cardSurface} space-y-2.5 p-4`}>
          <Skeleton className="h-4 w-24" />
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </div>
      </div>
    </div>
  )
}

/** Timetable grid + right course list skeleton. */
export function TimetableSkeleton() {
  return (
    <div role="status" aria-label="Loading timetable" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-4 w-36" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-20 rounded-lg" />
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-9 w-20 rounded-lg" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className={`${cardSurface} space-y-3 p-4`}>
          <div className="grid grid-cols-5 gap-3">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-5 w-full" />
            ))}
          </div>
          <Skeleton className="h-[420px] w-full rounded-lg" />
        </div>
        <div className={`${cardSurface} space-y-3 p-4`}>
          <Skeleton className="h-5 w-28" />
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  )
}

/** Stacked card skeleton shared by Profile, Completed, and Co-op pages. */
export function CardsPageSkeleton({ cols = 1, cards = 2 }: { cols?: 1 | 2; cards?: number }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className={`grid grid-cols-1 gap-6 ${cols === 2 ? "xl:grid-cols-2" : ""}`}>
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className={`${cardSurface} space-y-4 p-6`}>
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-10 w-3/4 rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  )
}
