import { describe, it, expect } from "vitest"
import { scoreTone, TONE_LABEL, changeTextClass } from "./score-tone"

describe("scoreTone (design reference thresholds)", () => {
  it("70 and above is good, 50–69 fair, below 50 poor", () => {
    expect(scoreTone(100)).toBe("good")
    expect(scoreTone(70)).toBe("good")
    expect(scoreTone(69)).toBe("fair")
    expect(scoreTone(50)).toBe("fair")
    expect(scoreTone(49)).toBe("poor")
    expect(scoreTone(0)).toBe("poor")
  })

  it("no score gives no tone rather than 'poor'", () => {
    expect(scoreTone(null)).toBeNull()
    expect(scoreTone(undefined)).toBeNull()
    expect(scoreTone("n/a")).toBeNull()
  })

  it("labels match the reference copy", () => {
    expect(TONE_LABEL).toEqual({ good: "Good", fair: "Fair", poor: "Needs work" })
  })

  it("change colour: good / bad / unknown", () => {
    expect(changeTextClass(true)).toBe("text-good-ink")
    expect(changeTextClass(false)).toBe("text-poor-ink")
    expect(changeTextClass(null)).toBe("text-text-faint")
  })
})
