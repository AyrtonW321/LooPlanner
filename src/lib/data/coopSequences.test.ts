import { describe, expect, it } from "vitest"
import { PROGRAMS_BY_FACULTY } from "./profile"
import {
  COOP_SEQUENCES,
  defaultSequenceId,
  getProgramSequences,
  getSequence,
  sequenceFromPlan,
  slotsForPlan,
} from "./coopSequences"

describe("program co-op sequences", () => {
  it("assigns eight study terms to every listed sequence", () => {
    for (const [faculty, programs] of Object.entries(PROGRAMS_BY_FACULTY)) {
      for (const program of programs) {
        for (const sequence of getProgramSequences(faculty, program).sequences) {
          expect(sequence.slots.filter((slot) => slot.type === "study"), `${faculty}/${program}/${sequence.id}`).toHaveLength(8)
        }
      }
    }
  })

  it("looks up overlapping program names by faculty too", () => {
    expect(getProgramSequences("Science", "Psychology").sequences[0].id).toBe("sci-psych")
    expect(getProgramSequences("Arts", "Psychology").sequences[0].id).toBe("arts-2")
    expect(getProgramSequences("Engineering", "Software Engineering").sequences[0].id).toBe("eng-se")
    expect(getProgramSequences("Mathematics", "Software Engineering").sequences[0].id).toBe("eng-se")
  })

  it("keeps legacy ids and falls back for unlisted programs", () => {
    expect(getSequence("seq4").id).toBe("seq4")
    expect(defaultSequenceId("no", "Health", "Kinesiology")).toBe("regular")
    expect(defaultSequenceId("yes", "Health", "Kinesiology")).toBe("health-kin")
    expect(getProgramSequences("Science", "Optometry").note)
      .toBe("Sequences for Optometry aren't added yet. Pick the closest one and edit it.")
    expect(getProgramSequences("Mathematics", "Unlisted program").note)
      .toBe("Sequences for Unlisted program aren't added yet. Pick the closest one and edit it.")
  })

  it("selects a saved template by slots and preserves custom slots", () => {
    const sequences = getProgramSequences("Engineering", "Mechanical Engineering").sequences
    const template = sequences[0]
    const savedTemplate = template.slots.map((slot) => ({ ...slot, id: `custom-${slot.id}` }))
    expect(sequenceFromPlan({ sequenceId: "seq1", slots: savedTemplate }, sequences)?.id).toBe(template.id)

    const customSlots = [{ id: "mine", type: "off" as const, label: "Break" }]
    const plan = { sequenceId: "unavailable", slots: customSlots }
    expect(slotsForPlan(plan, sequences)).toBe(customSlots)
    expect(sequenceFromPlan(plan, sequences)).toBeNull()
  })

  it("keeps the legacy Math sequence list available", () => {
    expect(COOP_SEQUENCES.map((sequence) => sequence.id)).toEqual(["seq1", "seq2", "seq3", "seq4", "regular"])
  })
})
