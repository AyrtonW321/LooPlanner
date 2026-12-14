export type SlotType = "study" | "work" | "off"

export type CoopSlot = {
  id: string
  type: SlotType
  label: string
}

export type CoopSequence = {
  id: string
  label: string
  description: string
  slots: CoopSlot[]
}

type SequenceDefinition = {
  faculty: string
  programs: string[]
  id: string
  label: string
  terms: string
}

const definition = (faculty: string, programs: string[], id: string, label: string, terms: string): SequenceDefinition => ({
  faculty, programs, id, label, terms,
})

const MATH_PROGRAMS = [
  "Actuarial Science", "Applied Mathematics", "Applied Mathematics with Scientific Computing and Scientific Machine Learning",
  "Biostatistics", "Combinatorics and Optimization", "Computational Mathematics", "Computer Science",
  "Computing and Financial Management", "Data Science", "Information Technology Management", "Mathematical Economics",
  "Mathematical Finance", "Mathematical Optimization", "Mathematical Physics", "Mathematical Studies", "Mathematics",
  "Mathematics/Financial Analysis and Risk Management", "Mathematics Teaching", "Pure Mathematics", "Statistics",
]

const DEFINITIONS: SequenceDefinition[] = [
  definition("Mathematics", MATH_PROGRAMS, "seq1", "Sequence 1", "S S W S W S W S W S W S W S"),
  definition("Mathematics", MATH_PROGRAMS, "seq2", "Sequence 2", "S S W S S W S W S W S W W S"),
  definition("Mathematics", MATH_PROGRAMS, "seq3", "Sequence 3", "S S O S W S W S W S W S W W S"),
  definition("Mathematics", MATH_PROGRAMS, "seq4", "Sequence 4", "S S S W S W S W S W S W W S"),
  ...[
    ["ca1", "SEQ 6CA option 1", "S S O S W S W S S W S W S"],
    ["ca2", "SEQ 6CA option 2", "S S O S W S S W S W S W S"],
    ["ca3", "SEQ 6CA option 3", "S S O S W S W S S W W S S"],
    ["ca4", "SEQ 6CA option 4", "S S O S W S S W S S W W S"],
    ["ca5", "SEQ 6CA option 5", "S S O S W S S W S W W S S"],
    ["ca6", "SEQ 6CA option 6", "S S O S W S W S S S W W S"],
  ].map(([id, label, terms]) => definition("Mathematics", ["Mathematics/Chartered Professional Accountancy"], id, label, terms)),
  definition("Mathematics", ["Software Engineering"], "eng-se", "Stream 8", "S S W S W S W S W S W W S S"),

  definition("Engineering", ["Software Engineering"], "eng-se", "Stream 8", "S S W S W S W S W S W W S S"),
  definition("Engineering", ["Architectural Engineering"], "eng-ae", "Stream 4", "S W S W S W S W S W S S W S"),
  definition("Engineering", ["Environmental Engineering"], "eng-env", "Stream 4", "S W S W S W S W S W S W S S"),
  definition("Engineering", ["Geological Engineering"], "eng-geo", "Stream 4", "S W S W S W S W S W S W S S"),
  definition("Engineering", ["Systems Design Engineering"], "eng-syde-8", "Started Fall 2026 or later", "S S W S W S W S W S W W S S"),
  definition("Engineering", ["Systems Design Engineering"], "eng-syde-4", "Started Fall 2025 or earlier", "S W S W S W S W S W S W S S"),
  definition("Engineering", ["Biomedical Engineering"], "eng-bme-26", "Started Fall 2026 or later", "S S W S W S W S W W S W S S"),
  definition("Engineering", ["Biomedical Engineering"], "eng-bme-25", "Started Fall 2025 or earlier", "S S W S W S W S W S W W S S"),
  definition("Engineering", ["Civil Engineering"], "eng-civ", "Stream 8", "S S W S W S W S W S W S W S"),
  definition("Engineering", ["Management Engineering"], "eng-mgte-25", "Started Fall 2025 or later", "S S W S W S W S W S W W S S"),
  definition("Engineering", ["Management Engineering"], "eng-mgte-24", "Started Fall 2024 or earlier", "S S W S W S W S W S W S W S"),
  definition("Engineering", ["Nanotechnology Engineering"], "eng-nano", "Stream 8", "S S W S W S W W S S W W S S"),
  definition("Engineering", ["Chemical Engineering"], "eng-che-4", "Stream 4", "S W S W S W S W S S W W S S"),
  definition("Engineering", ["Chemical Engineering"], "eng-che-8", "Stream 8", "S S W S W S W S W W S W S S"),
  definition("Engineering", ["Computer Engineering"], "eng-ce-4", "Stream 4", "S W S W S W S W S S W S W S"),
  definition("Engineering", ["Computer Engineering"], "eng-ce-8", "Stream 8", "S S W S W S W S W S W S W S"),
  definition("Engineering", ["Electrical Engineering"], "eng-ee-4", "Stream 4", "S W S W S W S W S S W S W S"),
  definition("Engineering", ["Electrical Engineering"], "eng-ee-8", "Stream 8", "S S W S W S W S W S W S W S"),
  definition("Engineering", ["Mechanical Engineering"], "eng-me-4", "Stream 4", "S W S W S W S W S W S W S S"),
  definition("Engineering", ["Mechanical Engineering"], "eng-me-8", "Stream 8", "S S W S W S W S W S W W S S"),
  definition("Engineering", ["Mechatronics Engineering"], "eng-tron-4", "Stream 4", "S W S W S W S W S W S W S S"),
  definition("Engineering", ["Mechatronics Engineering"], "eng-tron-8", "Stream 8", "S S W S W S W S W S W W S S"),
  definition("Engineering", ["Architecture"], "arch", "Architecture", "S S O S W S W S W S W W S W S"),

  definition("Arts", ["Honours Arts and Business", "Economics", "English", "Fine Arts"], "arts-1", "Arts co-op", "S S O S W S W S W S W W S S"),
  definition("Arts", ["Global Business and Digital Arts"], "arts-gbda", "GBDA co-op", "S S O S S S W S W S W W S"),
  definition("Arts", ["Accounting and Financial Management"], "afm", "AFM co-op", "S S O S W S W S S W S W S"),
  definition("Arts", [
    "Anthropology", "Classical Studies", "Communication Studies", "French", "Gender and Social Justice", "History", "Honours Arts",
    "Legal Studies", "Liberal Studies", "Medieval Studies", "Music", "Peace and Conflict Studies", "Philosophy", "Political Science",
    "Psychology", "Religion, Culture, and Spirituality", "Sexualities, Relationships, and Families", "Social Development Studies",
    "Sociology", "Theatre and Performance",
  ], "arts-2", "Arts co-op", "S S O S S W S W S W S W W S"),

  definition("Environment", ["Climate and Environmental Change"], "env-cec", "Co-op", "S S O S W S W S W S S W W S"),
  definition("Environment", ["Environment and Business", "Environment, Resources and Sustainability", "Geography and Environmental Management", "Geomatics"], "env-1", "Co-op", "S S O S W S W S W S W W S S"),
  definition("Environment", ["Planning"], "env-plan", "Co-op", "S S O S S W S W S W S W W S"),
  definition("Environment", ["Sustainability and Financial Management"], "sfm", "SFM co-op", "S S O S W S W S S W S W S"),

  definition("Health", ["Health Sciences", "Public Health"], "health-1", "Co-op", "S S O S W S W S W S W W S S"),
  definition("Health", ["Kinesiology"], "health-kin", "Co-op", "S S O S S W W S W S W W S S"),
  definition("Health", ["Recreation and Leisure Studies", "Recreation, Leadership, and Health", "Sport and Recreation Management", "Therapeutic Recreation"], "health-rec", "Co-op", "S S O S W S W S W S W S W S"),

  definition("Science", ["Biochemistry", "Biology", "Chemistry", "Earth Sciences", "Environmental Sciences", "Medicinal Chemistry", "Science and Business"], "sci-1", "Co-op", "S S O S W S W S W S W W S S"),
  definition("Science", ["Biological and Medical Physics", "Mathematical Physics", "Physics", "Physics and Astronomy"], "sci-phys", "Co-op", "S S O S W S W W S W S W S S"),
  definition("Science", ["Materials and Nanosciences"], "sci-nano", "Co-op", "S S O S W S W S W W S W S S"),
  definition("Science", ["Psychology"], "sci-psych", "Co-op", "S S O S S W S W S W S W W S"),
  definition("Science", ["Science and Financial Management"], "sci-sfm", "Co-op", "S S O S W S S W S W S W S"),

  definition("School of Accounting and Finance", ["Accounting and Financial Management"], "afm", "AFM co-op", "S S O S W S W S S W S W S"),
  definition("School of Accounting and Finance", ["Sustainability and Financial Management"], "sfm", "SFM co-op", "S S O S W S W S S W S W S"),
  definition("School of Accounting and Finance", ["Science and Financial Management"], "sci-sfm", "Co-op", "S S O S W S S W S W S W S"),
]

export function slotsFromTerms(terms: string): CoopSlot[] {
  let studyTerms = 0
  let workTerms = 0
  const slots: CoopSlot[] = []
  for (const [index, term] of terms.trim().split(/\s+/).entries()) {
    if (term === "S") {
      studyTerms += 1
      const year = Math.ceil(studyTerms / 2)
      const half = studyTerms % 2 === 1 ? "A" : "B"
      slots.push({ id: `${year}${half}`, type: "study", label: `${year}${half}` })
    } else if (term === "W") {
      workTerms += 1
      slots.push({ id: `WT${workTerms}`, type: "work", label: `WT${workTerms}` })
    } else if (term === "O") {
      slots.push({ id: `Off-${index + 1}`, type: "off", label: "Off" })
    }
  }
  return slots
}

const regularSequence: CoopSequence = {
  id: "regular",
  label: "Regular (no co-op)",
  description: "Eight consecutive study terms, no work terms.",
  slots: slotsFromTerms("S S S S S S S S"),
}

function buildSequence({ id, label, terms }: SequenceDefinition): CoopSequence {
  return { id, label, description: "", slots: slotsFromTerms(terms) }
}

const mathSequences = DEFINITIONS.filter((item) => item.faculty === "Mathematics").map(buildSequence)

export const ALL_PROGRAM_SEQUENCES = [...DEFINITIONS.map(buildSequence), regularSequence]

export const COOP_SEQUENCES: CoopSequence[] = [
  ...mathSequences.slice(0, 4),
  regularSequence,
]

export type ProgramSequences = {
  sequences: CoopSequence[]
  fallback: boolean
  note: string | null
}

export function getProgramSequences(faculty: string | undefined, program: string | undefined): ProgramSequences {
  const matches = DEFINITIONS.filter((item) => item.faculty === faculty && item.programs.includes(program ?? ""))
  const supported = matches.length > 0
  const base = supported ? matches.map(buildSequence) : mathSequences.slice(0, 4)
  const displayProgram = program || "your program"
  return {
    sequences: [...base, regularSequence],
    fallback: !supported,
    note: supported ? null : `Sequences for ${displayProgram} aren't added yet. Pick the closest one and edit it.`,
  }
}

export function sequenceFromPlan(
  plan: { sequenceId: string; slots?: CoopSlot[] },
  sequences: CoopSequence[],
  fallbackId?: string,
): CoopSequence | null {
  if (plan.slots?.length) {
    const matched = sequences.find((sequence) =>
      sequence.slots.length === plan.slots!.length &&
      sequence.slots.every((slot, index) => slot.type === plan.slots![index].type && slot.label === plan.slots![index].label),
    )
    if (matched) return matched
    return null
  }
  return sequences.find((sequence) => sequence.id === plan.sequenceId)
    ?? sequences.find((sequence) => sequence.id === fallbackId)
    ?? sequences.find((sequence) => sequence.id !== "regular")
    ?? sequences.find((sequence) => sequence.id === "regular")
    ?? null
}

export function slotsForPlan(
  plan: { sequenceId: string; slots?: CoopSlot[] },
  sequences: CoopSequence[],
  fallbackId?: string,
): CoopSlot[] {
  if (plan.slots?.length) return plan.slots
  return sequenceFromPlan(plan, sequences, fallbackId)?.slots ?? sequences[0]?.slots ?? []
}

export function defaultSequenceId(
  coop: "yes" | "no" | undefined,
  faculty?: string,
  program?: string,
): string {
  const { sequences } = getProgramSequences(faculty, program)
  return coop === "no"
    ? "regular"
    : sequences.find((sequence) => sequence.id !== "regular")?.id ?? "seq1"
}

export function getSequence(id: string | undefined, faculty?: string, program?: string): CoopSequence {
  const { sequences } = getProgramSequences(faculty, program)
  return sequences.find((sequence) => sequence.id === id)
    ?? sequences.find((sequence) => sequence.id !== "regular")
    ?? regularSequence
}
