import { useState } from "react"
import {
  signInWithEmailAndPassword,
  signInWithPopup,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  type AuthProvider,
} from "firebase/auth"
import { auth } from "../../lib/firebase"
import { authErrorMessage } from "../../lib/errors"
import { Link, useNavigate } from "react-router-dom"
import { primaryButton } from "../../lib/ui"
import { EmailField, PasswordField, ProviderButtons } from "./AuthFields"
import AuthShell from "./AuthShell"

export default function Login() {
  const navigate = useNavigate()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence)
      await signInWithEmailAndPassword(auth, email, password)
      navigate("/app")
    } catch (err) {
      setError(authErrorMessage(err, "Couldn't sign in. Try again."))
    } finally {
      setLoading(false)
    }
  }

  const handleProvider = async (provider: AuthProvider, name: string) => {
    setError(null)
    setLoading(true)
    try {
      await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence)
      await signInWithPopup(auth, provider)
      navigate("/app")
    } catch (err) {
      setError(authErrorMessage(err, `Couldn't sign in with ${name}. Try again.`))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to continue planning." error={error}>
      <form onSubmit={handleLogin} className="mt-8 space-y-5">
        <EmailField value={email} onChange={setEmail} />

        <PasswordField
          value={password}
          onChange={setPassword}
          visible={showPassword}
          onToggleVisibility={() => setShowPassword((visible) => !visible)}
          placeholder="••••••••"
          autoComplete="current-password"
        />

        <div className="flex items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2.5 select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              disabled={loading}
              className="h-4 w-4 rounded border-border accent-gold"
            />
            <span className="text-sm text-ash">Remember me</span>
          </label>
          <Link to="/forgot-password" className="text-sm font-medium text-gold transition hover:text-gold-dim">
            Forgot password?
          </Link>
        </div>

        <button type="submit" disabled={loading} className={`${primaryButton} w-full py-2.5 text-sm`}>
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <ProviderButtons disabled={loading} onSelect={handleProvider} />

      <p className="mt-8 text-center text-sm text-ash">
        Don't have an account?{" "}
        <Link to="/register" className="font-medium text-gold transition hover:text-gold-dim">
          Register here
        </Link>
      </p>
      <p className="mt-3 text-center text-xs text-ash">
        <Link to="/privacy" className="inline-flex min-h-7 items-center text-fog underline underline-offset-4 transition hover:text-gold">
          Privacy
        </Link>
      </p>
    </AuthShell>
  )
}
