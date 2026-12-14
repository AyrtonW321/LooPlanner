import { useEffect, useMemo, useState } from "react"
import { Navigate, useNavigate } from "react-router-dom"
import ConstellationCanvas from "../../components/ConstellationCanvas"
import {
  EMPTY_META,
  PROGRAMS_BY_FACULTY,
  isProfileComplete,
  useProfileMeta,
  type ProfileMeta,
} from "../../lib/data/profile"
import { defaultSequenceId, getProgramSequences } from "../../lib/data/coop"
import { useUserDoc } from "../../lib/data/userDoc"
import { errorMessage } from "../../lib/errors"
import {
  CoopStep,
  FacultyStep,
  GradStep,
  ProgramStep,
  SequenceStep,
  TermStep,
  WelcomeStep,
} from "./onboarding/OnboardingSteps"
import { cardSurface, eyebrow, headingSm, primaryButton, subtleButton } from "../../lib/ui"

export default function Onboarding() {
  const navigate = useNavigate()
  const { user, meta, loading, complete, save } = useProfileMeta()
  const { update } = useUserDoc()

  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState<ProfileMeta>(EMPTY_META)
  const [sequenceChoice, setSequenceChoice] = useState<{ key: string; id: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Warn before an accidental tab close/refresh loses wizard progress.
  useEffect(() => {
    if (step === 0) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [step])

  const currentYear = new Date().getFullYear()
  const yearOptions = useMemo(
    () => Array.from({ length: 11 }, (_, i) => String(currentYear + i)),
    [currentYear]
  )
  const programOptions = useMemo(
    () => (draft.faculty ? PROGRAMS_BY_FACULTY[draft.faculty] ?? [] : []),
    [draft.faculty]
  )
  const sequenceSet = useMemo(
    () => getProgramSequences(draft.faculty, draft.program),
    [draft.faculty, draft.program],
  )
  const sequenceKey = `${draft.faculty}:${draft.program}:${draft.coop}`
  const seqId = sequenceChoice?.key === sequenceKey && sequenceSet.sequences.some((sequence) => sequence.id === sequenceChoice.id)
    ? sequenceChoice.id
    : defaultSequenceId(draft.coop, draft.faculty, draft.program)
  const setSeqId = (id: string) => setSequenceChoice({ key: sequenceKey, id })

  // Gate: wait for load, bounce out if not signed in or already onboarded.
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-ash dark:bg-void">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-gold" />
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  // If they already finished onboarding (e.g. came here by accident), skip.
  if (complete && isProfileComplete(meta)) return <Navigate to="/app" replace />

  const displayName = user.displayName?.split(" ")[0] || user.email?.split("@")[0] || "there"

  const steps = [
    {
      title: `Welcome, ${displayName} 👋`,
      subtitle: "Let's set up your academic profile. Takes 30 seconds.",
      valid: true,
      body: <WelcomeStep />,
    },
    {
      title: "What faculty are you in?",
      subtitle: "Choose your home faculty at Waterloo.",
      valid: !!draft.faculty,
      body: <FacultyStep draft={draft} setDraft={setDraft} />,
    },
    {
      title: "What's your program?",
      subtitle: "Your major or plan.",
      valid: !!draft.program,
      body: <ProgramStep draft={draft} setDraft={setDraft} programOptions={programOptions} />,
    },
    {
      title: "What term are you in now?",
      subtitle: "Your current academic term — used to track your progress.",
      valid: !!draft.currentTerm,
      body: <TermStep draft={draft} setDraft={setDraft} />,
    },
    {
      title: "Are you in co-op?",
      subtitle: "This affects how your terms are sequenced.",
      valid: true,
      body: <CoopStep draft={draft} setDraft={setDraft} />,
    },
    ...(draft.coop === "yes"
      ? [
          {
            title: "Pick your co-op sequence",
            subtitle: "How your study and work terms alternate. You can change this later.",
            valid: true,
            body: <SequenceStep seqId={seqId} setSeqId={setSeqId} sequences={sequenceSet.sequences} note={sequenceSet.note} />,
          },
        ]
      : []),
    {
      title: "When do you graduate?",
      subtitle: "Your expected graduation term.",
      valid: !!draft.gradTerm && !!draft.gradYear,
      body: <GradStep draft={draft} setDraft={setDraft} yearOptions={yearOptions} />,
    },
  ]

  const total = steps.length
  const current = steps[step]
  const isLast = step === total - 1

  const next = async () => {
    setError(null)
    if (!current.valid) return
    if (!isLast) {
      setStep((s) => s + 1)
      return
    }
    // Final step → save
    setSaving(true)
    try {
      await save(draft)
      if (draft.coop === "yes" && user) await update({ coopPlan: { sequenceId: seqId } })
      navigate("/app", { replace: true })
    } catch (err) {
      setError(errorMessage(err, "Failed to save your profile. Try again."))
    } finally {
      setSaving(false)
    }
  }

  const back = () => {
    setError(null)
    setStep((s) => Math.max(0, s - 1))
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-12 dark:bg-void">
      <ConstellationCanvas />

      <div className={`${cardSurface} relative z-10 w-full max-w-sm p-8`}>
        {/* Progress */}
        <div className="mb-8 flex gap-1.5">
          {steps.map((_, i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                i <= step ? "bg-primary" : "bg-muted"
              }`}
            />
          ))}
        </div>

        <p className={eyebrow}>
          Step {step + 1} of {total}
        </p>
        <h1 className={`${headingSm} mt-3`}>{current.title}</h1>
        <p className="mt-2 text-sm text-ash">{current.subtitle}</p>

        <div className="mt-8">{current.body}</div>

        {error && (
          <div role="alert" aria-live="polite" className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <div className="mt-8 flex items-center gap-3">
          {step > 0 && (
            <button
              type="button"
              onClick={back}
              disabled={saving}
              className={`${subtleButton} px-5 py-2.5 text-sm font-medium`}
            >
              Back
            </button>
          )}
          <button
            type="button"
            onClick={next}
            disabled={!current.valid || saving}
            className={`${primaryButton} flex-1 py-2.5 text-sm`}
          >
            {saving ? "Saving…" : isLast ? "Finish setup" : "Continue"}
          </button>
        </div>
      </div>
    </div>
  )
}
