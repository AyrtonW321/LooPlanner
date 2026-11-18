import { useEffect } from "react"
import { Navigate } from "react-router-dom"
import { useAdvisorPopup } from "../components/advisor/AdvisorContext"

/** Old /app/advisor links: open the popup over the dashboard instead of a page. */
export default function AdvisorPage() {
  const { setOpen } = useAdvisorPopup()
  useEffect(() => setOpen(true), [setOpen])
  return <Navigate to="/app" replace />
}
