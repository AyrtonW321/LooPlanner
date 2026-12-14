import { describe, expect, it } from "vitest"
import { layoutOverlaps } from "./overlapLayout"

const item = (key: string, day: number, start: number, end: number) => ({ key, day, start, end })

describe("layoutOverlaps", () => {
  it("places overlapping meetings side by side and reuses columns after they end", () => {
    const positioned = layoutOverlaps([
      item("a", 1, 600, 660),
      item("b", 1, 630, 690),
      item("c", 1, 660, 720),
    ])
    const byKey = new Map(positioned.map((entry) => [entry.item.key, entry]))
    expect(byKey.get("a")).toMatchObject({ column: 0, columnCount: 2 })
    expect(byKey.get("b")).toMatchObject({ column: 1, columnCount: 2 })
    expect(byKey.get("c")).toMatchObject({ column: 0, columnCount: 2 })
  })

  it("treats touching endpoints as non-overlapping and separates weekdays", () => {
    const positioned = layoutOverlaps([
      item("a", 0, 600, 660),
      item("b", 0, 660, 700),
      item("c", 1, 600, 660),
    ])
    expect(positioned.every((entry) => entry.column === 0 && entry.columnCount === 1)).toBe(true)
  })
})
