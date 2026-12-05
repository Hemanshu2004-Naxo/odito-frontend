import { describe, it, expect } from "vitest"
import { formatUsd, formatTokens, rangeParams, customRangeError } from "./aiUsageFormat"

describe("aiUsageFormat", () => {
  it("money: 4 decimals under a cent, 2 otherwise, dash when unknown", () => {
    expect(formatUsd(0.0042)).toBe("$0.0042")
    expect(formatUsd(0.00004)).toBe("$0.0000")
    expect(formatUsd(0)).toBe("$0.00")
    expect(formatUsd(0.01)).toBe("$0.01")
    expect(formatUsd(12.345)).toBe("$12.35")
    expect(formatUsd(1234.5)).toBe("$1,234.50")
    expect(formatUsd(null)).toBe("—")
  })

  it("tokens: 950, 12.4k, 3.2M", () => {
    expect(formatTokens(950)).toBe("950")
    expect(formatTokens(12400)).toBe("12.4k")
    expect(formatTokens(12000)).toBe("12k")
    expect(formatTokens(3_200_000)).toBe("3.2M")
    expect(formatTokens(undefined)).toBe("—")
  })

  it("range presets and custom validation", () => {
    const now = new Date("2026-12-03T15:00:00Z")
    expect(rangeParams("today", {}, now)).toEqual({ from: "2026-12-03T00:00:00.000Z" })
    expect(rangeParams("7d", {}, now)).toEqual({ from: "2026-11-26T15:00:00.000Z" })
    expect(rangeParams("90d", {}, now)).toEqual({ from: "2026-09-04T15:00:00.000Z", to: "2026-12-03T15:00:00.000Z" })
    expect(rangeParams("custom", { from: "2026-11-01", to: "2026-11-30" }, now)).toEqual({ from: "2026-11-01", to: "2026-11-30" })
    expect(customRangeError({ from: "2026-11-01", to: "2026-11-30" })).toBe(null)
    expect(customRangeError({ from: "2026-01-01", to: "2026-06-01" })).toMatch(/90 days/)
    expect(customRangeError({ from: "2026-02-01", to: "2026-01-01" })).toMatch(/before/)
  })
})
