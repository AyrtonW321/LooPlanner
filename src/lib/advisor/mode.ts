export type AdvisorMode = "closed" | "popup"

export function isAdvisorOpen(mode: AdvisorMode): boolean {
  return mode === "popup"
}

/** Round floating button toggles the mini popup on and off. */
export function toggleAdvisorPopup(mode: AdvisorMode): AdvisorMode {
  return mode === "closed" ? "popup" : "closed"
}

/** True when the user is already on the dedicated /app/advisor page. */
export function isAdvisorRoute(pathname: string): boolean {
  return pathname === "/app/advisor" || pathname.startsWith("/app/advisor/")
}

/** Floating bottom-right launcher is hidden on /app/advisor. */
export function showAdvisorLauncher(pathname: string): boolean {
  return !isAdvisorRoute(pathname)
}
