import {
  getGenerativeModel,
  Schema,
  type Content,
  type FunctionDeclaration,
  type Part,
} from "firebase/ai"
import { ai } from "../firebase"
import { trimAdvisorHistory } from "./history"
import { SYSTEM_INSTRUCTION } from "./systemPrompt"
import type { ToolExecutor } from "./types"

const MAX_TOOL_ROUNDS = 6

export const TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "get_student_context",
    description:
      "The student's program, current term, co-op, planned courses per term, completed courses with grades, passed/failed courses, and current alerts. Call this first.",
    parameters: Schema.object({ properties: {} }),
  },
  {
    name: "search_courses",
    description:
      "Search the live course catalog by keyword and optional subject code. Returns matching course codes and names to look up further.",
    parameters: Schema.object({
      properties: {
        query: Schema.string({ description: "Keyword to match in code or title" }),
        subject: Schema.string({ description: "Optional subject code, e.g. AMATH, CS, STAT" }),
      },
      optionalProperties: ["subject"],
    }),
  },
  {
    name: "get_course_details",
    description:
      "Full details for specific courses: description, prerequisite text, and UW Flow ratings (liked/useful/easy). Use this before describing or recommending a course.",
    parameters: Schema.object({
      properties: {
        codes: Schema.array({
          items: Schema.string(),
          description: "Course codes, e.g. ['AMATH 449','CS 479']",
        }),
      },
    }),
  },
  {
    name: "check_eligibility",
    description:
      "Whether the student meets a course's prerequisites, based on their passed courses and grades. Returns met | grade | missing | unknown plus the prerequisite structure. If status is unknown, tell the student you could not verify prerequisites.",
    parameters: Schema.object({ properties: { code: Schema.string() } }),
  },
  {
    name: "get_requirements",
    description:
      "The student's program requirements and which requirement groups are satisfied by their passed/planned courses, plus unit targets.",
    parameters: Schema.object({ properties: {} }),
  },
]

type TurnArgs = {
  /** Prior conversation history (Gemini Content[]), empty on the first turn. */
  history: Content[]
  userText: string
  declarations?: FunctionDeclaration[]
  execute: ToolExecutor
  model?: string
}

type TurnResult = { text: string; history: Content[] }

/**
 * Run one user turn against Gemini (via Firebase AI Logic). Executes any tool
 * calls locally against the app's own logic, feeds results back, and loops
 * until the model returns text. Returns the reply plus updated history.
 */
export async function runAdvisorTurn({
  history,
  userText,
  declarations,
  execute,
  model,
}: TurnArgs): Promise<TurnResult> {
  const genModel = getGenerativeModel(ai, {
    model: model ?? "gemini-2.5-flash",
    systemInstruction: SYSTEM_INSTRUCTION,
    tools: [{ functionDeclarations: declarations ?? TOOL_DECLARATIONS }],
  })

  const chat = genModel.startChat({ history: trimAdvisorHistory(history) })
  let result = await chat.sendMessage(userText)

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const calls = result.response.functionCalls() ?? []
    if (calls.length === 0) {
      return {
        text: result.response.text() || "…",
        history: trimAdvisorHistory(await chat.getHistory()),
      }
    }

    const parts: Part[] = []
    for (const call of calls) {
      let response: Record<string, unknown>
      try {
        response = await execute(call.name, (call.args ?? {}) as Record<string, unknown>)
      } catch (err) {
        response = { error: err instanceof Error ? err.message : "Tool failed." }
      }
      parts.push({ functionResponse: { name: call.name, response } })
    }

    result = await chat.sendMessage(parts)
  }

  return {
    text: "I did a lot of digging but couldn't wrap that up — try narrowing the question.",
    history: trimAdvisorHistory(await chat.getHistory()),
  }
}
