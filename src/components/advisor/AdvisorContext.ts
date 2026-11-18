import { createContext, useContext } from "react"

export type AdvisorPopup = { open: boolean; setOpen: (open: boolean) => void }

/** Provided by MainPage so the sidebar, routes and launcher share one popup state. */
export const AdvisorContext = createContext<AdvisorPopup | null>(null)

export function useAdvisorPopup(): AdvisorPopup {
  const ctx = useContext(AdvisorContext)
  if (!ctx) throw new Error("useAdvisorPopup must be used inside MainPage")
  return ctx
}
