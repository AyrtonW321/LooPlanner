import { useEffect } from "react"
import { Navigate } from "react-router-dom"
import { useAdvisorPopup } from "../components/advisor/AdvisorContext"

/** Old /app/advisor links: open the advisor over the dashboard instead of a separate page. */
export default function AdvisorPage() {
  const { setMode } = useAdvisorPopup()
  useEffect(() => setMode("full"), [setMode])
  return <Navigate to="/app" replace />
}
