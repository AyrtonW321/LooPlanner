export type AdvisorMode = "closed" | "popup" | "full"

export function isAdvisorOpen(mode: AdvisorMode): boolean {
  return mode !== "closed"
}

export function isAdvisorFullScreen(mode: AdvisorMode): boolean {
  return mode === "full"
}

/** Round floating button toggles the mini popup on and off. */
export function toggleAdvisorPopup(mode: AdvisorMode): AdvisorMode {
  return mode === "closed" ? "popup" : "closed"
}

/** Expand button promotes the mini popup to full screen. */
export function expandAdvisorMode(mode: AdvisorMode): AdvisorMode {
  return mode === "popup" ? "full" : mode
}

/** Floating launcher must not be clickable while the advisor is full screen. */
export function isLauncherInteractive(mode: AdvisorMode): boolean {
  return mode !== "full"
}
