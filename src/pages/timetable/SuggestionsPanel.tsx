import type { ChosenSection } from "../../lib/schedule/conflicts"
import { cardSurface, primaryButton, textLink } from "../../lib/ui"

/** Conflict-free section combinations offered by "Suggest fix". */
export default function SuggestionsPanel({
  suggestions,
  onApply,
  onDismiss,
}: {
  suggestions: ChosenSection[][]
  onApply: (combo: ChosenSection[]) => void
  onDismiss: () => void
}) {
  return (
    <div className={`${cardSurface} p-4`}>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-bone">Conflict-free suggestions</h2>
        <button onClick={onDismiss} className={`${textLink} min-h-6 px-2 text-xs`}>Dismiss</button>
      </div>
      {suggestions.length === 0 ? (
        <p className="text-sm text-fog">No conflict-free combination found for these courses.</p>
      ) : (
        <div className="space-y-2">
          {suggestions.map((combo, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted p-3">
              <div className="flex flex-1 flex-wrap gap-1.5">
                {combo.map((c) => (
                  <span key={c.section.id} className="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px]">
                    <span className="font-mono font-medium text-gold">{c.code}</span>{" "}
                    <span className="text-fog">{c.section.type} {c.section.section}</span>
                  </span>
                ))}
              </div>
              <button onClick={() => onApply(combo)} className={`${primaryButton} px-3 py-1.5 text-xs`}>Apply</button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
