import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react"
import { Maximize2, Sparkles, X } from "lucide-react"
import { useAdvisorPopup } from "./AdvisorContext"
import {
  expandAdvisorMode,
  isAdvisorFullScreen,
  isLauncherInteractive,
  toggleAdvisorPopup,
} from "../../lib/advisor/mode"

// Lazy so firebase/ai only loads once someone opens the advisor.
const AdvisorChat = lazy(() => import("./AdvisorChat"))

const TEASER_KEY = "advisor-teaser-seen"

function teaserSeen(): boolean {
  try {
    return sessionStorage.getItem(TEASER_KEY) === "1"
  } catch {
    return true
  }
}

/** Floating bottom-right advisor button, one-time teaser bubble, and the chat popup/full-screen dialog. */
export default function AdvisorLauncher() {
  const { mode, open, setMode } = useAdvisorPopup()
  const fullScreen = isAdvisorFullScreen(mode)
  const showLauncher = isLauncherInteractive(mode)
  // Stays mounted after the first open so an in-flight reply survives closing or expanding.
  const [mounted, setMounted] = useState(open)
  const [teaser, setTeaser] = useState(false)
  const launcherRef = useRef<HTMLButtonElement | null>(null)

  if (open && !mounted) setMounted(true)

  useEffect(() => {
    if (teaserSeen()) return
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
  }, [])

  const close = useCallback(() => {
    setMode("closed")
    requestAnimationFrame(() => launcherRef.current?.focus())
  }, [setMode])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open, close])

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

      {showLauncher && (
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
      )}

      {mounted && (
        <section
          role="dialog"
          aria-label="Academic advisor"
          aria-modal={fullScreen || undefined}
          hidden={!open}
          className={
            fullScreen
              ? "fixed inset-0 z-50 flex flex-col overflow-hidden bg-popover text-bone"
              : "fixed inset-0 z-50 flex flex-col overflow-hidden bg-popover text-bone sm:inset-auto sm:bottom-24 sm:right-6 sm:h-[560px] sm:max-h-[calc(100vh-8rem)] sm:w-[380px] sm:rounded-2xl sm:border sm:border-border sm:shadow-2xl"
          }
        >
          <header className={`flex items-center justify-between border-b border-border py-3 ${fullScreen ? "px-4 sm:px-6" : "px-4"}`}>
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Sparkles size={16} className="text-gold" aria-hidden="true" />
              Academic advisor
            </h2>
            <div className="flex items-center gap-1">
              {!fullScreen && (
                <button
                  type="button"
                  onClick={() => setMode(expandAdvisorMode(mode))}
                  className="hidden rounded-md p-1.5 text-fog transition hover:bg-muted hover:text-bone sm:inline-flex"
                  aria-label="Expand academic advisor to full screen"
                  title="Expand to full screen"
                >
                  <Maximize2 size={16} aria-hidden="true" />
                </button>
              )}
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
          <Suspense fallback={<div className="flex flex-1 items-center justify-center text-sm text-fog">Loading…</div>}>
            <AdvisorChat active={open} fullScreen={fullScreen} />
          </Suspense>
        </section>
      )}
    </>
  )
}
