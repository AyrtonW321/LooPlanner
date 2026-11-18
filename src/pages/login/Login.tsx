import { useState } from "react"
import {
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
} from "firebase/auth"
import { auth } from "../../lib/firebase"
import { errorMessage } from "../../lib/errors"
import { Link, useNavigate } from "react-router-dom"
import ConstellationCanvas from "../../components/ConstellationCanvas"
import { cardSurface, eyebrow, headingSm, primaryButton, subtleButton } from "../../lib/ui"
import { EmailField, GoogleIcon, PasswordField } from "./AuthFields"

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
      setError(errorMessage(err, "Login failed."))
    } finally {
      setLoading(false)
    }
  }

  const handleGoogle = async () => {
    setError(null)
    setLoading(true)
    try {
      await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence)
      const provider = new GoogleAuthProvider()
      await signInWithPopup(auth, provider)
      navigate("/app")
    } catch (err) {
      setError(errorMessage(err, "Google sign-in failed."))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-void px-4 py-12">
      <ConstellationCanvas opacity={0.6} />

      <div className={`${cardSurface} relative z-10 w-full max-w-sm p-8`}>
        <p className={eyebrow}>UW Course Planner</p>
        <h1 className={`${headingSm} mt-3`}>Welcome back</h1>
        <p className="mt-2 text-sm text-ash">Sign in to continue planning.</p>

        {error && (
          <div role="alert" aria-live="polite" className="mt-6 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="mt-8 space-y-5">
          <div className="space-y-1.5">
            <EmailField value={email} onChange={setEmail} />
          </div>

          <div className="space-y-1.5">
            <PasswordField
              value={password}
              onChange={setPassword}
              visible={showPassword}
              onToggleVisibility={() => setShowPassword((visible) => !visible)}
              placeholder="••••••••"
              autoComplete="current-password"
            />
          </div>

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

          <button type="submit" disabled={loading} className={`${primaryButton} w-full py-2.5 text-sm`}>
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-muted" />
          <span className="text-xs text-ash">or</span>
          <div className="h-px flex-1 bg-muted" />
        </div>

        <button
          onClick={handleGoogle}
          disabled={loading}
          type="button"
          className={`${subtleButton} flex w-full items-center justify-center gap-3 py-2.5 text-sm`}
        >
          <GoogleIcon />
          Continue with Google
        </button>

        <p className="mt-8 text-center text-sm text-ash">
          Don't have an account?{" "}
          <Link to="/register" className="font-medium text-gold transition hover:text-gold-dim">
            Register here
          </Link>
        </p>
      </div>
    </div>
  )
}
