import type { ReactNode } from "react"
import ConstellationCanvas from "../../components/ConstellationCanvas"
import { cardSurface, eyebrow, headingSm } from "../../lib/ui"

/** Background and card shared by the sign-in, register and password-reset pages. */
export default function AuthShell({
  title,
  subtitle,
  error,
  children,
}: {
  title: string
  subtitle: string
  error: string | null
  children: ReactNode
}) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-12 dark:bg-void">
      <ConstellationCanvas />

      <div className={`${cardSurface} relative z-10 w-full max-w-sm p-8`}>
        <p className={eyebrow}>UW Course Planner</p>
        <h1 className={`${headingSm} mt-3`}>{title}</h1>
        <p className="mt-2 text-sm text-ash">{subtitle}</p>

        {error && (
          <div role="alert" aria-live="polite" className="mt-6 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        {children}
      </div>
    </div>
  )
}
