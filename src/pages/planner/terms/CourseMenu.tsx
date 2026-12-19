import { popoverSurface } from "../../../lib/ui"

const ITEM = "block w-full px-3 py-2 text-left text-xs text-bone transition hover:bg-muted"

type Props = {
  prevTerm: string | null
  nextTerm: string | null
  onInfo: () => void
  onEditGrade: () => void
  onMove: (term: string) => void
}

/** Info / Edit menu for a planned course. Callers close it inside each handler. */
export default function CourseMenu({ prevTerm, nextTerm, onInfo, onEditGrade, onMove }: Props) {
  return (
    <div role="menu" className={`${popoverSurface} absolute right-6 top-8 z-40 w-40 overflow-hidden`}>
      <button role="menuitem" onClick={onInfo} className={ITEM}>
        Info
      </button>
      <button role="menuitem" onClick={onEditGrade} className={ITEM}>
        Edit grade
      </button>
      {/* Keyboard alternative to drag-and-drop for moving a course between terms. */}
      {prevTerm && (
        <button role="menuitem" onClick={() => onMove(prevTerm)} className={ITEM}>
          Move to {prevTerm}
        </button>
      )}
      {nextTerm && (
        <button role="menuitem" onClick={() => onMove(nextTerm)} className={ITEM}>
          Move to {nextTerm}
        </button>
      )}
    </div>
  )
}
