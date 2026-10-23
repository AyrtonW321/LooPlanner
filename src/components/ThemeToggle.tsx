import { useSyncExternalStore } from "react"
import { Moon, Sun } from "lucide-react"

const subscribe = (listener: () => void) => {
  window.addEventListener("themechange", listener)
  const sync = (event: StorageEvent) => {
    if (event.key !== "uw-theme") return
    document.documentElement.classList.toggle("dark", event.newValue === "dark")
    listener()
  }
  window.addEventListener("storage", sync)
  return () => {
    window.removeEventListener("themechange", listener)
    window.removeEventListener("storage", sync)
  }
}

export default function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, () => document.documentElement.classList.contains("dark") ? "dark" : "light", () => "light")
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark"
    document.documentElement.classList.toggle("dark", next === "dark")
    try { localStorage.setItem("uw-theme", next) } catch { /* Storage may be unavailable. */ }
    window.dispatchEvent(new Event("themechange"))
  }
  return (
    <button type="button" onClick={toggle} className="theme-toggle" aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
      {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
      <span className="sr-only">Change appearance</span>
    </button>
  )
}
