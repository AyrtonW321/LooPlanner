import { useMemo, useState } from "react"
import { Outlet, Navigate } from "react-router-dom"
import NavBar from "../components/NavBar"
import AdvisorLauncher from "../components/advisor/AdvisorLauncher"
import ConstellationCanvas from "../components/ConstellationCanvas"
import { AdvisorContext } from "../components/advisor/AdvisorContext"
import { isAdvisorOpen, type AdvisorMode } from "../lib/advisor/mode"
import { useProfileMeta } from "../lib/data/profile"
import { pageContainer } from "../lib/ui"

export default function MainPage() {
  const { user, loading, complete } = useProfileMeta()
  const [advisorMode, setAdvisorMode] = useState<AdvisorMode>("closed")
  const advisor = useMemo(
    () => ({
      mode: advisorMode,
      open: isAdvisorOpen(advisorMode),
      setMode: setAdvisorMode,
      setOpen: (open: boolean) => setAdvisorMode(open ? "full" : "closed"),
    }),
    [advisorMode],
  )

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-void text-ash">
        <div className="flex items-center gap-3">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-gold" />
          <span className="text-sm">Loading…</span>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  // First-run users (or anyone who never finished setup) must onboard first.
  if (!complete) {
    return <Navigate to="/onboarding" replace />
  }

  return (
    <AdvisorContext.Provider value={advisor}>
      <div className="workspace-shell relative min-h-screen bg-background dark:bg-void">
        <ConstellationCanvas />
        <a href="#main-content" className="skip-link">Skip to content</a>
        <NavBar user={user} />
        <div className="workspace-body">
          <main id="main-content" className={`${pageContainer} workspace-content relative z-10 flex-1 py-8 text-bone`}>
            <Outlet />
          </main>
        </div>
        <AdvisorLauncher />
      </div>
    </AdvisorContext.Provider>
  )
}
