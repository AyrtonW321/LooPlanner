import { MessageSquare, Plus, Sparkles, Trash2 } from "lucide-react"
import AdvisorChat from "../components/advisor/AdvisorChat"
import { useAdvisorPopup } from "../components/advisor/AdvisorContext"
import { MAX_ADVISOR_SESSIONS } from "../lib/advisor/sessions"
import { cardSurface, headingSm, subtleButton } from "../lib/ui"

/** Dedicated workspace page for the Academic Advisor with saved chat sessions and 1-click course planning. */
export default function AdvisorPage() {
  const {
    sessions,
    activeSessionId,
    selectSession,
    startNewChat,
    removeSession,
  } = useAdvisorPopup()

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null

  return (
    <div className="space-y-5">
      {/* Workspace page header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className={`${headingSm} flex items-center gap-2 text-bone`}>
            <Sparkles size={22} className="text-gold" aria-hidden="true" />
            Academic advisor
          </h1>
          <p className="mt-1 text-sm text-fog">
            Ask about electives, prerequisites, degree progress, or co-op planning.
          </p>
        </div>

        <button
          type="button"
          onClick={startNewChat}
          className={`${subtleButton} inline-flex items-center gap-1.5 px-3 py-2 text-sm`}
        >
          <Plus size={15} aria-hidden="true" />
          New chat
        </button>
      </div>

      {/* Mobile / tablet compact session switcher */}
      {sessions.length > 0 && (
        <div className="flex items-center gap-2 lg:hidden">
          <select
            aria-label="Saved advisor sessions"
            value={activeSessionId ?? "__new__"}
            onChange={(e) => {
              if (e.target.value === "__new__") startNewChat()
              else selectSession(e.target.value)
            }}
            className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-bone outline-none focus:border-gold"
          >
            <option value="__new__">New chat</option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
          {activeSession && (
            <button
              type="button"
              onClick={() => removeSession(activeSession.id)}
              className={`${subtleButton} inline-flex items-center justify-center p-2 text-fog hover:text-destructive`}
              aria-label={`Delete chat "${activeSession.title}"`}
              title="Delete chat"
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Main layout: desktop saved-sessions rail + viewport-filling chat card */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside
          aria-label="Saved advisor chats"
          className={`${cardSurface} hidden h-[calc(100dvh-13.5rem)] min-h-[440px] flex-col overflow-hidden lg:flex`}
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-ash">
              Saved chats
            </span>
            <span className="text-xs text-fog">
              {sessions.length}/{MAX_ADVISOR_SESSIONS}
            </span>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {sessions.length === 0 ? (
              <p className="px-2 py-6 text-center text-xs text-fog">
                Your recent chats are saved here automatically so you can pick up where you left off.
              </p>
            ) : (
              <ul className="space-y-1">
                {sessions.map((s) => {
                  const isActive = s.id === activeSessionId
                  return (
                    <li key={s.id} className="group flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => selectSession(s.id)}
                        aria-current={isActive ? "true" : undefined}
                        className={`flex min-w-0 flex-1 items-start gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                          isActive
                            ? "bg-gold-soft font-medium text-gold"
                            : "text-mist hover:bg-muted hover:text-bone"
                        }`}
                      >
                        <MessageSquare size={14} className="mt-0.5 shrink-0 opacity-70" aria-hidden="true" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">{s.title}</span>
                          <span className="block text-[11px] font-normal text-ash">
                            {s.messages.length} message{s.messages.length === 1 ? "" : "s"}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSession(s.id)}
                        className="rounded-md p-1.5 text-ash opacity-0 transition hover:bg-muted hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100"
                        aria-label={`Delete chat "${s.title}"`}
                        title="Delete chat"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </aside>

        <section
          aria-label="Academic advisor conversation"
          className={`${cardSurface} flex h-[calc(100dvh-13.5rem)] min-h-[440px] flex-col overflow-hidden`}
        >
          <AdvisorChat active variant="page" />
        </section>
      </div>
    </div>
  )
}
