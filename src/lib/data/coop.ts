import { useCallback, useMemo } from "react"
import { useUserDoc } from "./userDoc"
import { useProfileMeta } from "./profile"
import type { PlannedCourse } from "./degreePlan"
import {
  COOP_SEQUENCES,
  defaultSequenceId,
  getProgramSequences,
  getSequence,
  sequenceFromPlan,
  slotsForPlan,
  type CoopSlot,
} from "./coopSequences"

export { COOP_SEQUENCES, defaultSequenceId, getProgramSequences, getSequence, sequenceFromPlan, slotsForPlan }
export type { CoopSequence, CoopSlot, SlotType } from "./coopSequences"

export type WorkRecord = {
  status: "employed" | "unemployed"
  employer?: string
}

export type CoopPlan = {
  sequenceId: string
  /** When set, this user-customized ordering overrides the template. */
  slots?: CoopSlot[]
  work: Record<string, WorkRecord>
  onlineCourses: Record<string, PlannedCourse[]>
}

/** The active ordered slots: custom if present, else the template's. */
export function effectiveSlots(plan: CoopPlan, faculty?: string, program?: string, coop?: "yes" | "no"): CoopSlot[] {
  const { sequences } = getProgramSequences(faculty, program)
  return slotsForPlan(plan, sequences, defaultSequenceId(coop, faculty, program))
}

export function useCoopPlan() {
  const { data, loading, update } = useUserDoc()
  const { meta } = useProfileMeta()

  const plan = useMemo<CoopPlan>(() => {
    const d = data?.coopPlan as Partial<CoopPlan> | undefined
    return {
      sequenceId: d?.sequenceId ?? defaultSequenceId(meta?.coop, meta?.faculty, meta?.program),
      slots: d?.slots,
      work: d?.work ?? {},
      onlineCourses: d?.onlineCourses ?? {},
    }
  }, [data, meta?.coop, meta?.faculty, meta?.program])

  const sequenceSet = useMemo(
    () => getProgramSequences(meta?.faculty, meta?.program),
    [meta?.faculty, meta?.program],
  )
  const selectedSequence = useMemo(
    () => sequenceFromPlan(plan, sequenceSet.sequences, defaultSequenceId(meta?.coop, meta?.faculty, meta?.program)),
    [plan, sequenceSet.sequences, meta?.coop, meta?.faculty, meta?.program],
  )
  const slots = useMemo(
    () => slotsForPlan(plan, sequenceSet.sequences, defaultSequenceId(meta?.coop, meta?.faculty, meta?.program)),
    [plan, sequenceSet.sequences, meta?.coop, meta?.faculty, meta?.program],
  )

  const persist = useCallback((next: CoopPlan) => update({ coopPlan: next }), [update])

  // Choosing a stream resets the editable slots to that template.
  const setSequence = useCallback(
    (sequenceId: string) => {
      const sequence = sequenceSet.sequences.find((item) => item.id === sequenceId)
        ?? getSequence(sequenceId, meta?.faculty, meta?.program)
      persist({ ...plan, sequenceId: sequence.id, slots: sequence.slots.map((s) => ({ ...s })) })
    },
    [plan, persist, sequenceSet.sequences, meta?.faculty, meta?.program]
  )

  const setSlots = useCallback(
    (slots: CoopSlot[]) => persist({ ...plan, slots }),
    [plan, persist]
  )

  const reorderSlots = useCallback(
    (from: number, to: number) => {
      const nextSlots = slots.map((s) => ({ ...s }))
      if (from < 0 || from >= nextSlots.length || to < 0 || to >= nextSlots.length) return
      const [moved] = nextSlots.splice(from, 1)
      nextSlots.splice(to, 0, moved)
      persist({ ...plan, slots: nextSlots })
    },
    [plan, slots, persist]
  )

  const addWorkTerm = useCallback(() => {
    const nextSlots = slots.map((s) => ({ ...s }))
    const n = nextSlots.filter((s) => s.type === "work").length + 1
    nextSlots.push({ id: `WT-${crypto.randomUUID()}`, type: "work", label: `WT${n}` })
    persist({ ...plan, slots: nextSlots })
  }, [plan, slots, persist])

  const removeSlot = useCallback(
    (id: string) => {
      const nextSlots = slots
        .filter((s) => s.id !== id)
        .map((s) => ({ ...s }))
      persist({ ...plan, slots: nextSlots })
    },
    [plan, slots, persist]
  )

  const setWork = useCallback(
    (slotId: string, record: WorkRecord) =>
      persist({ ...plan, work: { ...plan.work, [slotId]: record } }),
    [plan, persist]
  )

  const addOnlineCourse = useCallback(
    (slotId: string, course: PlannedCourse) => {
      const list = plan.onlineCourses[slotId] ?? []
      if (list.some((c) => c.code === course.code)) return
      persist({
        ...plan,
        onlineCourses: { ...plan.onlineCourses, [slotId]: [...list, course] },
      })
    },
    [plan, persist]
  )

  const removeOnlineCourse = useCallback(
    (slotId: string, code: string) => {
      const list = plan.onlineCourses[slotId] ?? []
      persist({
        ...plan,
        onlineCourses: { ...plan.onlineCourses, [slotId]: list.filter((c) => c.code !== code) },
      })
    },
    [plan, persist]
  )

  return {
    plan,
    slots,
    sequences: sequenceSet.sequences,
    sequenceNote: sequenceSet.note,
    selectedSequence,
    loading,
    setSequence,
    setSlots,
    reorderSlots,
    addWorkTerm,
    removeSlot,
    setWork,
    addOnlineCourse,
    removeOnlineCourse,
  }
}
