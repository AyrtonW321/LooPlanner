import { Link } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import { useUserDoc } from "../lib/data/userDoc"
import { cardSurface, headingSm, textLink } from "../lib/ui"

const CONTACT_EMAIL =
  (import.meta.env.VITE_PRIVACY_CONTACT_EMAIL as string | undefined)?.trim() ||
  "PRIVACY_CONTACT_EMAIL"

export default function PrivacyPage() {
  const { user } = useUserDoc()
  const isPlaceholder = CONTACT_EMAIL === "PRIVACY_CONTACT_EMAIL"

  return (
    <div className="min-h-screen bg-background px-4 py-10 text-bone sm:px-6 sm:py-16 dark:bg-void">
      <div className="mx-auto max-w-2xl space-y-6">
        <Link
          to={user ? "/app" : "/"}
          className={`${textLink} inline-flex min-h-8 items-center gap-1.5 text-sm`}
        >
          <ArrowLeft size={15} aria-hidden="true" />
          {user ? "Back to workspace" : "Back to home"}
        </Link>

        <header className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-[0.1em] text-gold">UW Course Planner</p>
          <h1 className={headingSm}>Privacy</h1>
          <p className="text-sm leading-relaxed text-fog">
            UW Course Planner is an independent student project, not affiliated with the University of
            Waterloo. We do not sell your data, run ads, or share your information with marketers.
          </p>
        </header>

        <div className={`${cardSurface} space-y-6 p-6 text-sm leading-relaxed text-mist sm:p-8`}>
          <section className="space-y-2">
            <h2 className="text-base font-medium text-bone">What we store in your account</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-fog">
              <li>
                <strong className="font-medium text-bone">Sign-in details:</strong> your email,
                display name, and sign-in provider (email/password, Google, or GitHub) through
                Firebase Authentication.
              </li>
              <li>
                <strong className="font-medium text-bone">Academic plan:</strong> your faculty,
                program, co-op status, current term, expected graduation, planned and locked terms,
                completed courses, grades, co-op sequence, timetable, and saved schedules.
              </li>
              <li>
                <strong className="font-medium text-bone">Profile photo (optional):</strong> if you
                upload an avatar on your profile page, that image is saved in Firebase Storage.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-medium text-bone">What stays only in your browser</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-fog">
              <li>
                <strong className="font-medium text-bone">Advisor chat history:</strong> kept in
                your browser’s <code className="font-mono text-xs text-bone">sessionStorage</code> so
                a refresh does not erase your conversation. It is not written to your database
                account and clears when you close the tab.
              </li>
              <li>
                <strong className="font-medium text-bone">Preferences and cache:</strong> your light
                or dark theme, catalog card/list view, and cached public UW course catalog data live
                in <code className="font-mono text-xs text-bone">localStorage</code>.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-medium text-bone">Where your data is stored</h2>
            <p className="text-fog">
              Account data is stored in Google Firebase in the United States (Firestore{" "}
              <code className="font-mono text-xs text-bone">nam5</code> multi-region). Only your
              signed-in account can read or write your Firestore document.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-medium text-bone">Who else receives data</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-fog">
              <li>
                <strong className="font-medium text-bone">Google (Firebase, Gemini, reCAPTCHA):</strong>{" "}
                hosts your account and database, verifies requests against bots with reCAPTCHA
                Enterprise, and processes messages you send to the Academic Advisor (along with the
                plan and grade details needed to answer your question) using Gemini.
              </li>
              <li>
                <strong className="font-medium text-bone">Sentry (crash reporting):</strong> receives
                error diagnostics when something crashes in production so bugs can be fixed. Reports
                strip your email, name, grades, course plan, and request bodies, keep session replay
                off, and include at most a one-way hashed user ID.
              </li>
              <li>
                <strong className="font-medium text-bone">UW Open Data &amp; UW Flow:</strong> used
                to fetch public course catalogs, sections, and ratings by course code only.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-medium text-bone">Deleting your data</h2>
            <p className="text-fog">
              You can permanently delete your account and all stored data (profile, degree plan,
              grades, timetable, saved schedules, and uploaded avatar) at any time from your{" "}
              <Link to="/app/profile" className={textLink}>
                Profile page
              </Link>{" "}
              using <strong className="font-medium text-bone">Delete account and data</strong>. If
              you cannot sign in or need help, email{" "}
              {isPlaceholder ? (
                <code className="font-mono text-xs text-bone">{CONTACT_EMAIL}</code>
              ) : (
                <a href={`mailto:${CONTACT_EMAIL}`} className={textLink}>
                  {CONTACT_EMAIL}
                </a>
              )}{" "}
              from the email address linked to your account.
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}
