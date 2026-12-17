import { Bell } from "lucide-react"
import { Link } from "react-router-dom"
import { badgeLabel, useAlerts, type AlertKind } from "../lib/alerts"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu"

const KIND_DOT: Record<AlertKind, string> = {
  "missing-grade": "bg-gold",
  failed: "bg-red-500",
  "prereq-grade": "bg-orange-400",
  "heavy-term": "bg-amber-400",
  "hard-stack": "bg-amber-400",
  "same-term-prereq": "bg-amber-400",
  "season-mismatch": "bg-amber-400",
}

export default function NotificationBell() {
  const alerts = useAlerts()
  const label = badgeLabel(alerts.length)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="theme-toggle relative"
        aria-label={`Notifications, ${alerts.length} unread`}
      >
        <Bell size={18} />
        {label && (
          <span className="absolute -top-1.5 -right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium text-white dark:bg-red-200 dark:text-red-950">
            {label}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Notifications</DropdownMenuLabel>
          {alerts.length === 0 && (
            <p className="px-1.5 py-3 text-center text-sm text-muted-foreground">You're all caught up</p>
          )}
          {alerts.map((a) => (
            <DropdownMenuItem key={a.id} render={<Link to={a.to} />} className="items-start gap-2 py-2">
              <span className={`mt-1.5 h-2 w-2 flex-shrink-0 rounded-full ${KIND_DOT[a.kind]}`} />
              <span className="min-w-0">
                <span className="block text-sm font-medium">{a.title}</span>
                <span className="block text-xs text-muted-foreground">{a.detail}</span>
              </span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
