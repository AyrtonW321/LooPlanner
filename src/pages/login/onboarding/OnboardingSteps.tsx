import type { Dispatch, SetStateAction } from "react"
import SelectMenu from "../../../components/SelectMenu"
import { PROGRAMS_BY_FACULTY, type GradTerm, type ProfileMeta } from "../../../lib/data/profile"
import type { CoopSequence } from "../../../lib/data/coop"
import { ALL_TERM_IDS } from "../../../lib/data/degreePlan"

const FACULTIES = Object.keys(PROGRAMS_BY_FACULTY)
const TERMS: GradTerm[] = ["Fall", "Winter", "Spring"]

type DraftProps = { draft: ProfileMeta; setDraft: Dispatch<SetStateAction<ProfileMeta>> }

export function WelcomeStep() {
  return (
    <div className="rounded-[var(--radius-input)] border border-border bg-muted p-5 text-sm leading-relaxed text-fog">
      We'll use this to track your degree requirements, validate prerequisites,
      and recommend courses. You can change any of it later in Profile Settings.
    </div>
  )
}

export function FacultyStep({ draft, setDraft }: DraftProps) {
  return (
    <SelectMenu
      label="Faculty"
      value={draft.faculty}
      placeholder="Select faculty"
      options={FACULTIES}
      onChange={(faculty) =>
        setDraft((p) => ({
          ...p,
          faculty,
          program: p.faculty === faculty ? p.program : "",
        }))
      }
    />
  )
}

export function ProgramStep({ draft, setDraft, programOptions }: DraftProps & { programOptions: string[] }) {
  return (
    <SelectMenu
      label="Program"
      value={draft.program}
      placeholder={draft.faculty ? "Select program" : "Pick a faculty first"}
      options={programOptions}
      disabled={!draft.faculty}
      onChange={(program) => setDraft((p) => ({ ...p, program }))}
    />
  )
}

export function TermStep({ draft, setDraft }: DraftProps) {
  return (
    <SelectMenu
      label="Current term"
      value={draft.currentTerm}
      placeholder="Select your current term"
      options={[...ALL_TERM_IDS]}
      onChange={(term) => setDraft((p) => ({ ...p, currentTerm: term }))}
    />
  )
}

export function CoopStep({ draft, setDraft }: DraftProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {(["yes", "no"] as const).map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => setDraft((p) => ({ ...p, coop: opt }))}
          className={`rounded-[var(--radius-input)] border px-4 py-6 text-center transition ${
            draft.coop === opt
              ? "border-gold/60 bg-gold/10 text-gold"
              : "border-border bg-muted text-mist hover:bg-muted"
          }`}
        >
          <span className="text-lg font-medium">{opt === "yes" ? "Co-op" : "Regular"}</span>
          <span className="mt-1 block text-xs text-ash">
            {opt === "yes" ? "Alternating work terms" : "No work terms"}
          </span>
        </button>
      ))}
    </div>
  )
}

export function SequenceStep({
  seqId,
  setSeqId,
  sequences,
  note,
}: {
  seqId: string
  setSeqId: (id: string) => void
  sequences: CoopSequence[]
  note: string | null
}) {
  return (
    <div className="space-y-2">
      {sequences.filter((s) => s.id !== "regular").map((s) => (
        <button
          key={s.id}
          type="button"
          onClick={() => setSeqId(s.id)}
          className={`w-full rounded-[var(--radius-input)] border px-4 py-3 text-left transition ${
            seqId === s.id ? "border-gold/60 bg-gold/10" : "border-border bg-muted hover:bg-muted"
          }`}
        >
          <span className={`text-sm font-medium ${seqId === s.id ? "text-gold" : "text-bone"}`}>
            {s.label}
          </span>
          {s.description && <span className="mt-0.5 block text-xs text-ash">{s.description}</span>}
        </button>
      ))}
      {note && <p className="pt-2 text-sm text-fog">{note}</p>}
    </div>
  )
}

export function GradStep({ draft, setDraft, yearOptions }: DraftProps & { yearOptions: string[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <SelectMenu
        label="Term"
        value={draft.gradTerm}
        placeholder="Select term"
        options={TERMS}
        onChange={(t) => setDraft((p) => ({ ...p, gradTerm: t as GradTerm }))}
      />
      <SelectMenu
        label="Year"
        value={draft.gradYear ? String(draft.gradYear) : ""}
        placeholder="Select year"
        options={yearOptions}
        onChange={(y) => setDraft((p) => ({ ...p, gradYear: Number(y) }))}
      />
    </div>
  )
}
