import { useMemo, useState } from "react"
import SelectMenu from "../../components/SelectMenu"
import { errorMessage } from "../../lib/errors"
import { ALL_TERM_IDS } from "../../lib/data/degreePlan"
import { EMPTY_META, PROGRAMS_BY_FACULTY, type GradTerm, type ProfileMeta } from "../../lib/data/profile"
import { cardSurface, headingSm, labelText, primaryButton, subtleButton } from "../../lib/ui"
import { SummaryRow } from "./ProfileFields"
import type { RunAction } from "./types"
import { useUnsavedWarning } from "./useUnsavedWarning"

const TERMS: GradTerm[] = ["Fall", "Winter", "Spring"]

export default function AcademicSettingsCard({
  meta,
  saving,
  run,
  save,
  setError,
}: {
  meta: ProfileMeta | null
  saving: boolean
  run: RunAction
  save: (next: ProfileMeta) => Promise<void>
  setError: (msg: string | null) => void
}) {
  const [editSettings, setEditSettings] = useState(false)
  const [draft, setDraft] = useState<ProfileMeta>(EMPTY_META)
  useUnsavedWarning(editSettings)

  const currentYear = new Date().getFullYear()
  const yearOptions = useMemo(
    () => Array.from({ length: 11 }, (_, i) => String(currentYear + i)),
    [currentYear]
  )
  const programOptions = useMemo(
    () => (draft.faculty ? PROGRAMS_BY_FACULTY[draft.faculty] ?? [] : []),
    [draft.faculty]
  )

  // Draft starts from the saved profile each time editing opens.
  const startEditing = () => {
    setDraft(meta ?? EMPTY_META)
    setEditSettings(true)
  }

  const saveSettings = () =>
    run(async () => {
      if (!draft.faculty) return fail("Please select a faculty.")
      if (!draft.program) return fail("Please select a program.")
      if (!draft.gradTerm || !draft.gradYear) return fail("Please set your graduation term and year.")
      await save(draft)
      setEditSettings(false) // collapse back to summary
      return "Settings saved."
    }, (err) => errorMessage(err, "Failed to save settings."))

  const fail = (msg: string) => {
    setError(msg)
    return null
  }

  const cancelSettings = () => {
    setDraft(meta ?? EMPTY_META)
    setEditSettings(false)
    setError(null)
  }

  const coopLabel = (meta?.coop ?? "yes") === "yes" ? "Co-op" : "Regular"
  const gradLabel = meta?.gradTerm && meta?.gradYear ? `${meta.gradTerm} ${meta.gradYear}` : ""

  return (
    <div className={`${cardSurface} p-6`}>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className={headingSm}>Academic Profile</h2>
          <p className="text-sm text-ash">Used for degree audits, prerequisites, and recommendations.</p>
        </div>
        {!editSettings && (
          <button type="button" onClick={startEditing} className={`${subtleButton} px-4 py-2 text-sm font-medium`}>
            Edit
          </button>
        )}
      </div>

      {!editSettings ? (
        <div>
          <SummaryRow label="Faculty" value={meta?.faculty ?? ""} />
          <SummaryRow label="Program" value={meta?.program ?? ""} />
          <SummaryRow label="Current term" value={meta?.currentTerm ?? ""} />
          <SummaryRow label="Co-op" value={coopLabel} />
          <SummaryRow label="Graduation" value={gradLabel} />
        </div>
      ) : (
        <div className="space-y-4">
          <SelectMenu
            label="Faculty"
            value={draft.faculty}
            placeholder="Select faculty"
            options={Object.keys(PROGRAMS_BY_FACULTY)}
            disabled={saving}
            onChange={(faculty) =>
              setDraft((p) => ({ ...p, faculty, program: p.faculty === faculty ? p.program : "" }))
            }
          />
          <SelectMenu
            label="Program"
            value={draft.program}
            placeholder={draft.faculty ? "Select program" : "Select faculty first"}
            options={programOptions}
            disabled={saving || !draft.faculty}
            onChange={(program) => setDraft((p) => ({ ...p, program }))}
          />
          <SelectMenu
            label="Current term"
            value={draft.currentTerm}
            placeholder="Select your current term"
            options={[...ALL_TERM_IDS]}
            disabled={saving}
            onChange={(term) => setDraft((p) => ({ ...p, currentTerm: term }))}
          />

          <div className="space-y-1.5">
            <label className={labelText}>Co-op</label>
            <div className="grid grid-cols-2 gap-3">
              {(["yes", "no"] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  disabled={saving}
                  onClick={() => setDraft((p) => ({ ...p, coop: opt }))}
                  className={`rounded-[var(--radius-input)] border py-2.5 text-sm font-medium transition ${
                    draft.coop === opt
                      ? "border-gold/60 bg-gold/10 text-gold"
                      : "border-border bg-muted text-mist hover:bg-muted"
                  }`}
                >
                  {opt === "yes" ? "Co-op" : "Regular"}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectMenu
              label="Graduation term"
              value={draft.gradTerm}
              placeholder="Select term"
              options={TERMS}
              disabled={saving}
              onChange={(t) => setDraft((p) => ({ ...p, gradTerm: t as GradTerm }))}
            />
            <SelectMenu
              label="Graduation year"
              value={draft.gradYear ? String(draft.gradYear) : ""}
              placeholder="Select year"
              options={yearOptions}
              disabled={saving}
              onChange={(y) => setDraft((p) => ({ ...p, gradYear: Number(y) }))}
            />
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={cancelSettings}
              disabled={saving}
              className={`${subtleButton} px-5 py-2.5 text-sm font-medium`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={saveSettings}
              disabled={saving}
              className={`${primaryButton} flex-1 py-2.5 text-sm`}
            >
              {saving ? "Saving…" : "Save settings"}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
