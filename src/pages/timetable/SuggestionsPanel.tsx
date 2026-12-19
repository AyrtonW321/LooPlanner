import {
  MAX_SECTIONS_PER_SLOT,
  type ChosenSection,
  type ComboSearchResult,
} from "../../lib/schedule/conflicts"
import { cardSurface, primaryButton, textLink } from "../../lib/ui"

/** Conflict-free section combinations offered by "Suggest fix". */
export default function SuggestionsPanel({
  suggestions,
  onApply,
  onDismiss,
}: {
  suggestions: ComboSearchResult
  onApply: (combo: ChosenSection[]) => void
  onDismiss: () => void
}) {
  const { combos, exhausted, truncatedSlots } = suggestions

  return (
    <div className={`${cardSurface} space-y-2.5 p-4`}>
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-bone">Conflict-free suggestions</h2>
        <button onClick={onDismiss} className={`${textLink} min-h-7 px-2 text-xs`}>Dismiss</button>
      </div>

      {exhausted && (
        <p className="rounded-lg border border-gold/30 bg-gold/10 px-3 py-2 text-xs text-alert-warn">
          Search stopped early — there were too many section combinations to check them all.
        </p>
      )}

      {truncatedSlots.length > 0 && (
        <p className="rounded-lg border border-gold/30 bg-gold/10 px-3 py-2 text-xs text-alert-warn">
          Only the first {MAX_SECTIONS_PER_SLOT} sections were checked for:{" "}
          {truncatedSlots.map((s) => `${s.code} ${s.type} (${s.total})`).join(", ")}.
        </p>
      )}

      {combos.length === 0 ? (
        <p className="text-sm text-fog">
          {exhausted
            ? "No conflict-free combination was found within the search limit."
            : "No conflict-free combination found for these courses."}
        </p>
      ) : (
        <div className="space-y-2">
          {combos.map((combo, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted p-3">
              <div className="flex flex-1 flex-wrap gap-1.5">
                {combo.map((c) => (
                  <span key={c.section.id} className="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px]">
                    <span className="font-mono font-medium text-gold">{c.code}</span>{" "}
                    <span className="text-fog">{c.section.type} {c.section.section}</span>
                  </span>
                ))}
              </div>
              <button onClick={() => onApply(combo)} className={`${primaryButton} min-h-7 px-3 py-1.5 text-xs`}>Apply</button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
