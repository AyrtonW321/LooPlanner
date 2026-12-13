import { useState } from "react"
import { sendPasswordResetEmail } from "firebase/auth"
import { Link } from "react-router-dom"
import { auth } from "../../lib/firebase"
import { authErrorMessage, errorCode } from "../../lib/errors"
import { primaryButton } from "../../lib/ui"
import { EmailField } from "./AuthFields"
import AuthShell from "./AuthShell"

export default function ForgotPassword() {
  const [email, setEmail] = useState("")
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await sendPasswordResetEmail(auth, email)
      setSentTo(email)
    } catch (err) {
      // Same answer for unknown emails, so this page can't be used to find accounts.
      if (errorCode(err) === "auth/user-not-found") setSentTo(email)
      else setError(authErrorMessage(err, "Couldn't send the reset email. Try again."))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell title="Reset your password" subtitle="We'll email you a link to set a new one." error={error}>
      {sentTo ? (
        <p role="status" className="mt-8 rounded-lg border border-border bg-muted px-4 py-3 text-sm text-fog">
          If there's an account for <span className="font-medium text-bone">{sentTo}</span>, a reset link is on
          its way. Check your spam folder too.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <EmailField value={email} onChange={setEmail} />
          <button type="submit" disabled={loading} className={`${primaryButton} w-full py-2.5 text-sm`}>
            {loading ? "Sending…" : "Send reset link"}
          </button>
        </form>
      )}

      <p className="mt-8 text-center text-sm text-ash">
        <Link to="/login" className="font-medium text-gold transition hover:text-gold-dim">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  )
}
