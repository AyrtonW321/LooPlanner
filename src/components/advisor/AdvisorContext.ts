import { createContext, useContext } from "react"
import type { AdvisorMode } from "../../lib/advisor/mode"

export type AdvisorPopup = {
  mode: AdvisorMode
  open: boolean
  setMode: (mode: AdvisorMode) => void
  setOpen: (open: boolean) => void
}

/** Provided by MainPage so the sidebar, routes and launcher share one advisor state. */
export const AdvisorContext = createContext<AdvisorPopup | null>(null)

export function useAdvisorPopup(): AdvisorPopup {
  const ctx = useContext(AdvisorContext)
  if (!ctx) throw new Error("useAdvisorPopup must be used inside MainPage")
  return ctx
}
