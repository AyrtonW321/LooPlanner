import { useState } from "react"
import type { useDegreePlan } from "../../../lib/data/degreePlan"

type DragState = { from: string; code: string } | null
type HoverState = { term: string; index: number } | null

/** Drag-and-drop state for moving/reordering courses between terms. */
export function useTermDrag(moveCourse: ReturnType<typeof useDegreePlan>["moveCourse"]) {
  const [drag, setDrag] = useState<DragState>(null)
  const [hover, setHover] = useState<HoverState>(null)

  const reset = () => {
    setDrag(null)
    setHover(null)
  }

  const drop = (term: string) => {
    if (drag) moveCourse(drag.from, term, drag.code, hover?.term === term ? hover.index : undefined)
    reset()
  }

  return { drag, hover, setDrag, setHover, reset, drop }
}

export type TermDrag = ReturnType<typeof useTermDrag>
