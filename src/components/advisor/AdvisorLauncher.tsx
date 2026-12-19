import { useCallback, useEffect, useRef, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { Maximize2, SquarePen, Sparkles, X } from "lucide-react"
import { useAdvisorPopup } from "./AdvisorContext"
import AdvisorChat from "./AdvisorChat"
import { showAdvisorLauncher, toggleAdvisorPopup } from "../../lib/advisor/mode"

const TEASER_KEY = "advisor-teaser-seen"

function teaserSeen(): boolean {
  try {
    return sessionStorage.getItem(TEASER_KEY) === "1"
  } catch {
    return true
  }
}

/** Floating bottom-right advisor button, one-time teaser bubble, and mini chat popup (hidden on /app/advisor). */
export default function AdvisorLauncher() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { mode, open, setMode, sessions, activeSessionId, selectSession, startNewChat } =
    useAdvisorPopup()
  const visible = showAdvisorLauncher(pathname)

  const [teaser, setTeaser] = useState(false)
  const launcherRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!visible || teaserSeen()) return
    const show = setTimeout(() => {
      setTeaser(true)
      try {
        sessionStorage.setItem(TEASER_KEY, "1")
      } catch {
        // No sessionStorage: the teaser may show again next load, which is harmless.
      }
    }, 3000)
    const hide = setTimeout(() => setTeaser(false), 9000)
    return () => {
      clearTimeout(show)
      clearTimeout(hide)
    }
  }, [visible])

  const close = useCallback(() => {
    setMode("closed")
    requestAnimationFrame(() => launcherRef.current?.focus())
  }, [setMode])

  useEffect(() => {
    if (!open || !visible) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open, visible, close])

  if (!visible) return null

  const openFullPage = () => {
    setMode("closed")
    navigate("/app/advisor")
  }

  return (
    <>
      {teaser && !open && (
        <div className="fixed bottom-8 right-24 z-40 flex items-center gap-2 rounded-2xl border border-border bg-popover py-2 pl-3.5 pr-2 text-sm text-bone shadow-lg motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-right-2">
          <span>Ask me about your degree</span>
          <button
            type="button"
            onClick={() => setTeaser(false)}
            className="rounded-md p-1 text-ash transition hover:text-bone"
            aria-label="Dismiss"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <button
        ref={launcherRef}
        type="button"
        onClick={() => (open ? close() : setMode(toggleAdvisorPopup(mode)))}
        aria-label={open ? "Close academic advisor" : "Open academic advisor"}
        aria-expanded={open}
        className={`fixed bottom-6 right-6 z-40 h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${open ? "hidden sm:flex" : "flex"}`}
      >
        <Sparkles size={22} aria-hidden="true" />
      </button>

      {open && (
        <section
          role="dialog"
          aria-label="Academic advisor"
          className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-popover text-bone sm:inset-auto sm:bottom-24 sm:right-6 sm:h-[560px] sm:max-h-[calc(100vh-8rem)] sm:w-[380px] sm:rounded-2xl sm:border sm:border-border sm:shadow-2xl"
        >
          <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h2 className="flex shrink-0 items-center gap-2 text-sm font-semibold">
              <Sparkles size={16} className="text-gold" aria-hidden="true" />
              Advisor
            </h2>

            {sessions.length > 0 && (
              <select
                aria-label="Saved advisor sessions"
                value={activeSessionId ?? "__new__"}
                onChange={(e) => {
                  if (e.target.value === "__new__") startNewChat()
                  else selectSession(e.target.value)
                }}
                className="min-w-0 flex-1 truncate rounded-md border border-border bg-muted px-2 py-1 text-xs text-bone outline-none focus:border-gold"
              >
                <option value="__new__">New chat</option>
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            )}

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={startNewChat}
                className="rounded-md p-1.5 text-fog transition hover:bg-muted hover:text-bone"
                aria-label="Start new chat"
                title="New chat"
              >
                <SquarePen size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={openFullPage}
                className="rounded-md p-1.5 text-fog transition hover:bg-muted hover:text-bone"
                aria-label="Open full academic advisor page"
                title="Open full page"
              >
                <Maximize2 size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={close}
                className="rounded-md p-1.5 text-fog transition hover:bg-muted hover:text-bone"
                aria-label="Close advisor"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          </header>
          <AdvisorChat active={open} variant="popup" />
        </section>
      )}
    </>
  )
}
