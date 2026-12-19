import type { Content } from "firebase/ai"
import { describe, expect, it } from "vitest"
import { MAX_ADVISOR_HISTORY_MESSAGES, trimAdvisorHistory } from "./history"

const user = (text: string): Content => ({ role: "user", parts: [{ text }] })
const model = (text: string): Content => ({ role: "model", parts: [{ text }] })

describe("trimAdvisorHistory", () => {
  it("drops functionCall and functionResponse turns (including old grade payloads)", () => {
    const raw: Content[] = [
      user("What are my grades?"),
      { role: "model", parts: [{ functionCall: { name: "get_student_context", args: {} } }] },
      {
        role: "function",
        parts: [
          {
            functionResponse: {
              name: "get_student_context",
              response: { grades: [{ code: "CS 135", grade: 88 }] },
            },
          },
        ],
      },
      model("You passed CS 135 with 88%."),
    ]
    const trimmed = trimAdvisorHistory(raw)
    expect(trimmed).toEqual([user("What are my grades?"), model("You passed CS 135 with 88%.")])
    expect(JSON.stringify(trimmed)).not.toContain("functionResponse")
    expect(JSON.stringify(trimmed)).not.toContain("functionCall")
  })

  it("caps history to the last N messages and starts on a user turn", () => {
    const raw: Content[] = []
    for (let i = 1; i <= 15; i++) {
      raw.push(user(`Q${i}`))
      raw.push(model(`A${i}`))
    }
    const trimmed = trimAdvisorHistory(raw, MAX_ADVISOR_HISTORY_MESSAGES)
    expect(trimmed).toHaveLength(MAX_ADVISOR_HISTORY_MESSAGES)
    expect(trimmed[0]).toEqual(user("Q6"))
    expect(trimmed[trimmed.length - 1]).toEqual(model("A15"))

    // Odd cap that would slice onto a model turn drops that leading model turn
    const odd = trimAdvisorHistory(raw, 5)
    expect(odd[0].role).toBe("user")
    expect(odd).toEqual([user("Q14"), model("A14"), user("Q15"), model("A15")])
  })

  it("returns empty array when no user text turns exist", () => {
    expect(trimAdvisorHistory([model("hi")])).toEqual([])
    expect(trimAdvisorHistory([], 20)).toEqual([])
  })
})
