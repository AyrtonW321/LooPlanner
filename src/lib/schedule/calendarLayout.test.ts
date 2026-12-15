import { describe, expect, it } from "vitest"
import {
  CALENDAR_END,
  CALENDAR_HOURS,
  CALENDAR_START,
  eventVerticalPercent,
  formatHourLabel,
  hourTopPercent,
} from "./calendarLayout"

describe("calendarLayout", () => {
  it("covers 8am through the full 9pm hour ending at 10pm", () => {
    expect(CALENDAR_START).toBe(8 * 60)
    expect(CALENDAR_END).toBe(22 * 60)
    expect(CALENDAR_HOURS[0]).toBe(8)
    expect(CALENDAR_HOURS[CALENDAR_HOURS.length - 1]).toBe(21)
    expect(CALENDAR_HOURS).toHaveLength(14)
  })

  it("places 8am at 0% and leaves one full hour below 9pm", () => {
    expect(hourTopPercent(8)).toBe(0)
    expect(hourTopPercent(15)).toBe(50)
    expect(hourTopPercent(21)).toBeCloseTo((13 / 14) * 100, 6)
  })

  it("computes percentage bounds for events including the 9pm hour and clamps out-of-range meetings", () => {
    const evening = eventVerticalPercent(21 * 60, 22 * 60)
    expect(evening).not.toBeNull()
    expect(evening!.topPct).toBeCloseTo((13 / 14) * 100, 6)
    expect(evening!.heightPct).toBeCloseTo((1 / 14) * 100, 6)

    const clamped = eventVerticalPercent(7 * 60, 9 * 60)
    expect(clamped).toEqual({
      topPct: 0,
      heightPct: (1 / 14) * 100,
    })

    expect(eventVerticalPercent(6 * 60, 7 * 60)).toBeNull()
    expect(eventVerticalPercent(12 * 60, 12 * 60)).toBeNull()
  })

  it("formats full and compact hour labels", () => {
    expect(formatHourLabel(8)).toBe("8:00am")
    expect(formatHourLabel(12)).toBe("12:00pm")
    expect(formatHourLabel(21)).toBe("9:00pm")
    expect(formatHourLabel(8, true)).toBe("8a")
    expect(formatHourLabel(12, true)).toBe("12p")
    expect(formatHourLabel(21, true)).toBe("9p")
  })
})
