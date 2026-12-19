import { useEffect, useRef, useState } from "react"
import { useAdvisorPopup } from "./AdvisorContext"
import RecommendedCourses from "./RecommendedCourses"
import { inputSurface, primaryButton } from "../../lib/ui"

const STARTERS = [
  "What should I take next term?",
  "Am I on track to graduate?",
  "I'm interested in machine learning — which electives fit best?",
  "Do I meet the prerequisites for AMATH 449?",
]

/** Shared advisor conversation transcript + composer used by both /app/advisor and the mini popup. */
export default function AdvisorChat({
  active,
  variant = "popup",
}: {
  active: boolean
  variant?: "popup" | "page"
}) {
  const { messages, busy, error, send } = useAdvisorPopup()
  const [input, setInput] = useState("")
  const endRef = useRef<HTMLDivElement | null>(null)
  const composerRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    if (active) composerRef.current?.focus()
  }, [active, variant])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, busy])

  const submit = () => {
    const q = input.trim()
    if (!q || busy) return
    setInput("")
    void send(q)
  }

  const contentWidth = variant === "page" ? "mx-auto w-full max-w-3xl" : "w-full"

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Transcript */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className={`h-full ${contentWidth}`}>
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
              <p className="max-w-sm text-sm text-fog">
                I can reason over your plan, grades, requirements, and real course content. Try one of
                these:
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {STARTERS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void send(s)}
                    className="rounded-full border border-border bg-muted px-3 py-1.5 text-xs text-fog transition hover:border-gold/30 hover:text-gold"
                  >
                    {s}
                  </button>
                ))}
              </div>
              <p className="max-w-xs text-[11px] text-ash">
                Always confirm graduation-critical choices with your official advisor.
              </p>
            </div>
          ) : (
            <ul role="log" aria-live="polite" aria-relevant="additions" className="space-y-3">
              {messages.map((m, i) => (
                <li
                  key={i}
                  className={m.role === "user" ? "flex justify-end" : "flex flex-col items-start"}
                >
                  <div
                    className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm ${
                      m.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : "border border-border bg-muted text-mist"
                    }`}
                  >
                    {m.text}
                  </div>
                  {m.role === "model" && <RecommendedCourses text={m.text} />}
                </li>
              ))}
              {busy && (
                <li className="flex justify-start">
                  <div className="flex items-center gap-1.5 rounded-2xl border border-border bg-muted px-4 py-3">
                    <span className="sr-only">Advisor is typing…</span>
                    <span aria-hidden="true" className="h-1.5 w-1.5 animate-bounce rounded-full bg-ash [animation-delay:-0.2s]" />
                    <span aria-hidden="true" className="h-1.5 w-1.5 animate-bounce rounded-full bg-ash [animation-delay:-0.1s]" />
                    <span aria-hidden="true" className="h-1.5 w-1.5 animate-bounce rounded-full bg-ash" />
                  </div>
                </li>
              )}
              <div ref={endRef} />
            </ul>
          )}
        </div>
      </div>

      {error && (
        <div className="px-4 pb-2">
          <div role="alert" aria-live="polite" className={`${contentWidth} rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400`}>
            {error}
          </div>
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        className="border-t border-border p-3"
      >
        <div className={`${contentWidth} flex items-end gap-2`}>
          <textarea
            ref={composerRef}
            aria-label="Message to advisor"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                submit()
              }
            }}
            rows={1}
            placeholder="Ask your advisor…"
            className={`${inputSurface} max-h-32 flex-1 resize-none`}
          />
          <button type="submit" disabled={busy || !input.trim()} className={`${primaryButton} px-4 py-2.5 text-sm`}>
            Send
          </button>
        </div>
      </form>
    </div>
  )
}
