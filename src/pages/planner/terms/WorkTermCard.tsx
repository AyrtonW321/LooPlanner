import CourseSearch from "../../../components/CourseSearch"
import type { CoopSlot, useCoopPlan } from "../../../lib/data/coop"
import { cardSurface } from "../../../lib/ui"

type Props = {
  slot: CoopSlot
  coop: ReturnType<typeof useCoopPlan>
  onOpen: (code: string) => void
}

export default function WorkTermCard({ slot, coop, onOpen }: Props) {
  const record = coop.plan.work[slot.id]
  const online = coop.plan.onlineCourses[slot.id] ?? []
  // Show a work term on the planner only once it has real content.
  const hasContent = online.length > 0 || record?.status === "employed" || !!record?.employer?.trim()
  if (!hasContent) return null

  return (
    <div className={`${cardSurface} border-sky-500/20 p-4`}>
      <div className="mb-1 flex items-center justify-between">
        <span className="font-mono text-sm font-bold text-sky-300">{slot.label}</span>
        <span className="text-[10px] uppercase tracking-wide text-ash">Work term</span>
      </div>
      <p className="mb-2 text-xs text-fog">
        {record?.status === "employed" ? record.employer || "Employed" : "Online courses"}
      </p>

      {online.length > 0 && (
        <ul className="mb-2 space-y-1">
          {online.map((crs) => (
            <li key={crs.code} className="flex items-center gap-2 rounded-md px-1 py-1.5 hover:bg-muted">
              <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full bg-sky-400/70" title="Online course" />
              <button onClick={() => onOpen(crs.code)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                <span className="font-mono text-xs font-bold text-gold">{crs.code}</span>
                <span className="truncate text-xs text-fog">{crs.name}</span>
              </button>
              <button
                onClick={() => coop.removeOnlineCourse(slot.id, crs.code)}
                className="inline-flex size-6 flex-shrink-0 items-center justify-center rounded text-xs text-ash transition hover:text-red-400"
                aria-label={`Remove ${crs.code}`}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      <CourseSearch placeholder="Add an online course…" onPick={(c) => coop.addOnlineCourse(slot.id, c)} />
    </div>
  )
}
