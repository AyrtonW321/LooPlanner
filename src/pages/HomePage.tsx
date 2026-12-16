import { Link } from "react-router-dom"
import { CalendarDays, GitBranch, ListChecks } from "lucide-react"
import ConstellationCanvas from "../components/ConstellationCanvas"
import { display, bodyLg, caption, primaryButton, textLink } from "../lib/ui"

const FEATURES = [
  { label: "Requirements", detail: "Live degree audit against your program", Icon: ListChecks },
  { label: "Prerequisites", detail: "See what unlocks what, every term", Icon: GitBranch },
  { label: "Timetable", detail: "Build and export your real schedule", Icon: CalendarDays },
]

export default function HomePage() {
  return (
    <div className="relative flex min-h-screen items-center overflow-hidden bg-background px-6 sm:px-12 lg:px-24 dark:bg-void">
      <ConstellationCanvas opacity={1} />

      <div className="relative z-10 max-w-2xl py-24">
        <p className="flex items-center gap-2.5 text-[14px] font-semibold uppercase tracking-[0.12em] text-gold sm:text-[15px]">
          <span className="brand-mark text-foreground dark:text-bone" aria-hidden="true">
            W<span>.</span>
          </span>
          University of Waterloo
        </p>
        <h1 className={`${display} mt-4 font-semibold text-foreground dark:text-bone`}>
          Plan your degree with <span className="text-gold">clarity.</span>
        </h1>
        <p className={`${bodyLg} mt-6 max-w-md text-muted-foreground dark:text-mist`}>
          Track requirements, build your timetable, and see exactly what unlocks what — every term,
          mapped against the real course catalog.
        </p>

        <div className="glass mt-10 flex flex-wrap items-center gap-6 rounded-2xl p-6">
          <Link to="/login" className={`${primaryButton} px-8 py-3.5 text-sm uppercase tracking-[0.025em]`}>
            Sign in
          </Link>
          <Link
            to="/register"
            className="flex items-center justify-center rounded-full border border-gold/40 px-8 py-3.5 text-sm font-medium text-foreground transition hover:border-gold hover:bg-gold/10 hover:text-gold-dim focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:ring-offset-2 dark:text-bone"
          >
            Create an account
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {FEATURES.map(({ label, detail, Icon }) => (
            <div key={label} className="glass rounded-2xl border-border p-4">
              <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-lg bg-gold/10 text-gold">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="text-base font-semibold text-foreground dark:text-bone">{label}</p>
              <p className={`${caption} mt-1 text-muted-foreground dark:text-fog`}>{detail}</p>
            </div>
          ))}
        </div>

        <footer className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-2 text-caption text-muted-foreground dark:text-ash">
          <span>Built for University of Waterloo students</span>
          <span aria-hidden="true">·</span>
          <Link to="/privacy" className={`${textLink} inline-flex min-h-7 items-center`}>
            Privacy
          </Link>
        </footer>
      </div>
    </div>
  )
}
