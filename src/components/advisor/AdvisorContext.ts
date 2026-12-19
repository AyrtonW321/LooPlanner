import { createContext, useContext } from "react"
import type { AdvisorMode } from "../../lib/advisor/mode"
import type { AdvisorSession } from "../../lib/advisor/sessions"
import type { ChatMessage } from "../../lib/advisor/types"

export type AdvisorContextValue = {
  mode: AdvisorMode
  open: boolean
  setMode: (mode: AdvisorMode) => void
  sessions: AdvisorSession[]
  activeSessionId: string | null
  messages: ChatMessage[]
  busy: boolean
  error: string | null
  selectSession: (id: string) => void
  startNewChat: () => void
  removeSession: (id: string) => void
  send: (text: string) => Promise<void>
  resetLocal: () => void
}

/** Provided by MainPage so the sidebar, /app/advisor page, and floating popup share one live state. */
export const AdvisorContext = createContext<AdvisorContextValue | null>(null)

export function useAdvisorPopup(): AdvisorContextValue {
  const ctx = useContext(AdvisorContext)
  if (!ctx) throw new Error("useAdvisorPopup must be used inside AdvisorProvider")
  return ctx
}
