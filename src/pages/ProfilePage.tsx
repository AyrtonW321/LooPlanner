import { useState } from "react"
import { Link } from "react-router-dom"
import { useProfileMeta } from "../lib/data/profile"
import { headingSm, textLink } from "../lib/ui"
import AccountCard from "./profile/AccountCard"
import AcademicSettingsCard from "./profile/AcademicSettingsCard"
import type { RunAction } from "./profile/types"

export default function ProfilePage() {
  const { user, meta, loading, save } = useProfileMeta()
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (loading) {
    return (
      <div className="flex justify-center py-20 text-fog">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-gold" />
      </div>
    )
  }
  if (!user) return <div className="text-bone">Not signed in.</div>

  const run: RunAction = async (action, describeError) => {
    setSaving(true)
    setMessage(null)
    setError(null)
    try {
      const done = await action()
      if (done) setMessage(done)
    } catch (err) {
      setError(describeError(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <h1 className={headingSm}>Profile</h1>

      {error && (
        <div role="alert" aria-live="polite" className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          {error}
        </div>
      )}
      {message && (
        <div role="status" aria-live="polite" className="rounded-lg border border-green-500/30 bg-green-500/10 px-4 py-3 text-sm text-green-300">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <AccountCard user={user} saving={saving} run={run} setError={setError} />
        <AcademicSettingsCard meta={meta} saving={saving} run={run} save={save} setError={setError} />
      </div>

      <p className="text-xs text-fog">
        Want to know what is stored or request data deletion? Read our{" "}
        <Link to="/privacy" className={`${textLink} inline-flex min-h-7 items-center`}>
          Privacy page
        </Link>
        .
      </p>
    </div>
  )
}
