import SelectMenu from "../../components/SelectMenu"
import { ALL_TERM_IDS } from "../../lib/data/degreePlan"
import type { PlanStatus } from "../../lib/data/planStatus"
import { cardSurface, primaryButton, subtleButton } from "../../lib/ui"

type Props = {
  planTerm: string
  onTermChange: (t: string) => void
  state: PlanStatus["state"]
  onAdd: () => void
  onOpenPlanner: () => void
}

const BUTTON_LABEL = { planned: "In your plan", completed: "Completed", free: "Add to planner" }

export default function PlanCard({ planTerm, onTermChange, state, onAdd, onOpenPlanner }: Props) {
  return (
    <div className={`${cardSurface} p-5`}>
      <p className="mb-2 text-sm text-mist">Add to your plan</p>
      <div className="space-y-2.5">
        <SelectMenu label="Term" value={planTerm} options={[...ALL_TERM_IDS]} onChange={onTermChange} />
        <button
          onClick={onAdd}
          disabled={state !== "free"}
          className={`${primaryButton} w-full px-4 py-2.5 text-sm`}
        >
          {BUTTON_LABEL[state]}
        </button>
        <button onClick={onOpenPlanner} className={`${subtleButton} w-full px-4 py-2.5 text-sm font-medium`}>
          Open planner
        </button>
      </div>
    </div>
  )
}
