import { useState } from "react"
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom"
import { signOut, type User } from "firebase/auth"
import { ArrowUpRight, BookOpen, CalendarDays, ChevronRight, GraduationCap, LayoutDashboard, LogOut, Menu, Search, Settings, Sparkles } from "lucide-react"
import { auth } from "../lib/firebase"
import { clearLocalAdvisorSession } from "../lib/data/accountDelete"
import ThemeToggle from "./ThemeToggle"
import { textLink } from "../lib/ui"
import NotificationBell from "./NotificationBell"
import { useAdvisorPopup } from "./advisor/AdvisorContext"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "./ui/sheet"

const NAV_LINKS = [
  { to: "/app", label: "Overview", icon: LayoutDashboard },
  { to: "/app/courses", label: "Course catalog", icon: BookOpen },
  { to: "/app/planner", label: "Degree planner", icon: GraduationCap },
  { to: "/app/timetable", label: "Timetable", icon: CalendarDays },
]

export default function NavBar({ user }: { user: User }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [logoutError, setLogoutError] = useState(false)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { mode: advisorMode, setMode: setAdvisorMode } = useAdvisorPopup()
  const displayName = user.displayName || user.email?.split("@")[0] || "Student"
  const current = NAV_LINKS.find((link) => link.to === "/app" ? pathname === link.to : pathname.startsWith(link.to))
  const title = current?.label || "Profile settings"

  async function logout() {
    try {
      clearLocalAdvisorSession()
      setAdvisorMode("closed")
      await signOut(auth)
      navigate("/")
    } catch {
      setLogoutError(true)
    }
  }

  const navigation = (
    <>
      <Link to="/app" className="workspace-brand" onClick={() => setMobileOpen(false)}>
        <span className="brand-mark">W<span>.</span></span>
        <span>UW Planner<small>Your degree, thoughtfully planned.</small></span>
      </Link>
      <div className="sidebar-label">WORKSPACE</div>
      <nav className="workspace-nav" aria-label="Main navigation">
        {NAV_LINKS.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === "/app"} onClick={() => setMobileOpen(false)} className="workspace-nav-link">
            <Icon size={18} aria-hidden="true" /><span>{label}</span><ChevronRight size={14} className="nav-chevron" aria-hidden="true" />
          </NavLink>
        ))}
        <button
          type="button"
          className="workspace-nav-link w-full"
          aria-expanded={advisorMode === "full"}
          onClick={() => { setMobileOpen(false); setAdvisorMode("full") }}
        >
          <Sparkles size={18} aria-hidden="true" /><span>Academic advisor</span><ChevronRight size={14} className="nav-chevron" aria-hidden="true" />
        </button>
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-note"><GraduationCap size={22} /><p>A little planning.<br /><strong>A clearer path ahead.</strong></p><Link to="/app/planner" className={textLink} onClick={() => setMobileOpen(false)}>Make room for what’s next <ArrowUpRight size={14} /></Link></div>
        <NavLink to="/app/profile" className="workspace-nav-link" onClick={() => setMobileOpen(false)}><Settings size={18} /><span>Profile & settings</span></NavLink>
        <button type="button" className="workspace-nav-link w-full" onClick={logout}><LogOut size={18} /><span>Log out</span></button>
        {logoutError && <p role="alert" className="px-3 text-xs text-destructive">Couldn’t log out. Please try again.</p>}
        <Link to="/app/profile" className="sidebar-profile" onClick={() => setMobileOpen(false)}><span className="profile-initial">{displayName.slice(0, 1).toUpperCase()}</span><span className="min-w-0"><strong className="block truncate">{displayName}</strong><small className="block truncate">{user.email}</small></span><ChevronRight size={14} /></Link>
      </div>
    </>
  )

  return (
    <>
      <aside className="workspace-sidebar">{navigation}</aside>
      <header className="workspace-toolbar">
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" className="theme-toggle mobile-nav-toggle" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={20} /></button>
          <div className="toolbar-breadcrumb"><span>Workspace</span><ChevronRight size={14} /><strong>{title}</strong></div>
        </div>
        <div className="flex items-center gap-2 sm:gap-4">
          <form className="toolbar-search hidden sm:flex" role="search" onSubmit={(event) => { event.preventDefault(); navigate(`/app/courses?q=${encodeURIComponent(query.trim())}`) }}>
            <Search size={16} aria-hidden="true" /><input aria-label="Search course catalog" placeholder="Find a course…" value={query} onChange={(event) => setQuery(event.target.value)} /><button type="submit" aria-label="Search courses"><ArrowUpRight size={15} /></button>
          </form>
          <NotificationBell />
          <ThemeToggle />
          <Link to="/app/profile" className="profile-initial" aria-label="Open profile">{displayName.slice(0, 1).toUpperCase()}</Link>
        </div>
      </header>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="mobile-sidebar p-0">
          <SheetHeader className="sr-only"><SheetTitle>Workspace navigation</SheetTitle></SheetHeader>
          {navigation}
        </SheetContent>
      </Sheet>
    </>
  )
}
