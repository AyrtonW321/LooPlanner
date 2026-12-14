import { useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import CourseSearch from "../../components/CourseSearch"
import { useCoopPlan } from "../../lib/data/coop"
import { cardSurface, inputSurface, subtleButton } from "../../lib/ui"

export default function CoopPage() {
  const {
    plan,
    slots,
    loading,
    setSequence,
    sequences,
    sequenceNote,
    selectedSequence,
    reorderSlots,
    addWorkTerm,
    removeSlot,
    setWork,
    addOnlineCourse,
    removeOnlineCourse,
  } = useCoopPlan()

  const [dragIndex, setDragIndex] = useState<number | null>(null)

  if (loading) {
    return (
      <div className="flex justify-center py-20 text-fog">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-gold" />
      </div>
    )
  }

  const workSlots = slots.filter((s) => s.type === "work")

  const slotStyle = (type: string) =>
    type === "study"
      ? "border-gold/30 bg-gold/10 text-gold"
      : type === "work"
      ? "border-sky-500/30 bg-sky-500/10 text-sky-300"
      : "border-border bg-muted text-fog"

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-bone">Co-op</h1>
        <p className="mt-1 text-sm text-fog">
          Pick a sequence for your program or build your own, and track each work term.
        </p>
      </div>

      {/* Sequence selector */}
      <div className={`${cardSurface} p-5`}>
        <h2 className="mb-3 text-sm font-semibold text-bone">Co-op Sequence</h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {sequences.map((s) => (
            <button
              key={s.id}
              onClick={() => setSequence(s.id)}
              aria-pressed={selectedSequence?.id === s.id}
              className={`rounded-lg border px-4 py-3 text-left transition ${
                selectedSequence?.id === s.id
                  ? "border-gold/60 bg-gold/10"
                  : "border-border bg-muted hover:bg-muted"
              }`}
            >
              <p className="text-sm font-semibold text-bone">{s.label}</p>
              {s.description && <p className="mt-0.5 text-xs text-fog">{s.description}</p>}
            </button>
          ))}
        </div>
        {sequenceNote && <p className="mt-3 text-sm text-fog">{sequenceNote}</p>}
        <p className="mt-3 text-xs text-ash">
          Picking a sequence resets your custom layout below.
        </p>
      </div>

      {/* Manual schedule editor (drag to reorder) */}
      <div className={`${cardSurface} p-5`}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-bone">Your Schedule</h2>
          <button onClick={addWorkTerm} className={`${subtleButton} px-3 py-1.5 text-xs font-medium`}>
            + Add work term
          </button>
        </div>
        <p className="mb-3 text-xs text-ash">Drag terms to reorder your sequence, or use the arrows.</p>

        <div className="flex flex-wrap gap-2">
          {slots.map((slot, slotIndex) => (
            <div
              key={slot.id}
              draggable
              onDragStart={(e) => {
                setDragIndex(slotIndex)
                e.dataTransfer.effectAllowed = "move"
                e.dataTransfer.setData("text/plain", String(slotIndex))
              }}
              onDragOver={(e) => {
                e.preventDefault()
                e.dataTransfer.dropEffect = "move"
              }}
              onDrop={(e) => {
                e.preventDefault()
                if (dragIndex !== null) reorderSlots(dragIndex, slotIndex)
                setDragIndex(null)
              }}
              onDragEnd={() => setDragIndex(null)}
              className={`group flex cursor-grab items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium active:cursor-grabbing ${slotStyle(
                slot.type
              )} ${dragIndex === slotIndex ? "opacity-50" : ""}`}
            >
              <span>{slot.label}</span>
              <button
                onClick={() => reorderSlots(slotIndex, slotIndex - 1)}
                disabled={slotIndex === 0}
                className="inline-flex size-6 items-center justify-center rounded-full text-fog transition hover:text-bone focus-visible:text-bone disabled:opacity-20"
                aria-label={`Move ${slot.label} earlier`}
              >
                <ChevronLeft size={14} aria-hidden="true" />
              </button>
              <button
                onClick={() => reorderSlots(slotIndex, slotIndex + 1)}
                disabled={slotIndex === slots.length - 1}
                className="inline-flex size-6 items-center justify-center rounded-full text-fog transition hover:text-bone focus-visible:text-bone disabled:opacity-20"
                aria-label={`Move ${slot.label} later`}
              >
                <ChevronRight size={14} aria-hidden="true" />
              </button>
              <button
                onClick={() => removeSlot(slot.id)}
                className="inline-flex size-6 items-center justify-center rounded-full text-fog transition hover:text-red-400 focus-visible:opacity-100 group-hover:opacity-100"
                aria-label={`Remove ${slot.label}`}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-4 text-xs text-fog">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-gold/60" /> Study</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-sky-500/60" /> Work</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-zinc-500/60" /> Off</span>
        </div>
      </div>

      {/* Work terms */}
      {workSlots.length === 0 ? (
        <div className={`${cardSurface} p-6 text-sm text-fog`}>
          This schedule has no work terms. Use “Add work term” above.
        </div>
      ) : (
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-bone">Work Terms</h2>
          {workSlots.map((slot) => {
            const record = plan.work[slot.id] ?? { status: "unemployed" as const }
            const online = plan.onlineCourses[slot.id] ?? []
            return (
              <div key={slot.id} className={`${cardSurface} p-5`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="font-mono text-sm font-bold text-sky-300">{slot.label}</span>
                  <div className="flex gap-2">
                    {(["employed", "unemployed"] as const).map((status) => (
                      <button
                        key={status}
                        onClick={() => setWork(slot.id, { ...record, status })}
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium capitalize transition ${
                          record.status === status
                            ? "border-gold/60 bg-gold/10 text-gold"
                            : "border-border bg-muted text-fog hover:bg-muted"
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </div>

                {record.status === "employed" && (
                  <input
                    aria-label="Employer"
                    value={record.employer ?? ""}
                    onChange={(e) => setWork(slot.id, { ...record, employer: e.target.value })}
                    placeholder="Employer (e.g. Shopify)"
                    className={`${inputSurface} mt-3`}
                  />
                )}

                <div className="mt-4">
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-widest text-fog">
                    Online courses taken
                  </p>
                  {online.length > 0 && (
                    <ul className="mb-2 divide-y divide-border">
                      {online.map((course) => (
                        <li key={course.code} className="flex items-center gap-2 py-1.5">
                          <span className="font-mono text-xs font-bold text-gold">{course.code}</span>
                          <span className="truncate text-xs text-fog">{course.name}</span>
                          <button
                            onClick={() => removeOnlineCourse(slot.id, course.code)}
                            className="ml-auto inline-flex size-6 flex-shrink-0 items-center justify-center rounded text-xs text-ash transition hover:text-red-400"
                            aria-label={`Remove ${course.code}`}
                          >
                            ✕
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <CourseSearch
                    placeholder="Add an online course…"
                    onPick={(course) => addOnlineCourse(slot.id, course)}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
