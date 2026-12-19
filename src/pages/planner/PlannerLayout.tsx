import { NavLink, Outlet } from "react-router-dom"
import SampleDataBanner from "../../components/SampleDataBanner"

const TABS = [
  { to: "/app/planner", label: "Planner", end: true },
  { to: "/app/planner/degree", label: "My Degree", end: false },
  { to: "/app/planner/completed", label: "Completed", end: false },
  { to: "/app/planner/coop", label: "Co-op", end: false },
]

export default function PlannerLayout() {
  return (
    <div className="space-y-4">
      <nav className="planner-tabs flex overflow-x-auto">
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className="planner-tab"
          >
            {t.label}
          </NavLink>
        ))}
      </nav>

      <SampleDataBanner />

      <div className="min-w-0">
        <Outlet />
      </div>
    </div>
  )
}
