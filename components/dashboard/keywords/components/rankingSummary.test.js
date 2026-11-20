import { describe, it, expect } from "vitest"
import { BANDS, bandOf, buildRankingSummary, chipBand, deviceRanks, linePoints, weekDelta } from "./rankingSummary"

const mobile = (current_rank, over = {}) => ({ last_scan_status: "ok", current_rank, ...over })

describe("bands", () => {
  it("5 bands, edges inclusive; unknown rank is no band", () => {
    expect(BANDS).toHaveLength(5)
    expect([1, 3, 4, 10, 11, 20, 21, 50, 51, 100].map(bandOf)).toEqual(["b1", "b1", "b2", "b2", "b3", "b3", "b4", "b4", "b5", "b5"])
    expect(bandOf(null)).toBeNull()
    expect(bandOf(undefined)).toBeNull()
    expect([2, 8, 15, 30].map(chipBand)).toEqual(["good", "blue", "fair", "poor"])
  })
})

describe("deviceRanks", () => {
  it("desktop: an explicit null current_rank stays null (never falls back to best); a legacy doc without the field does", () => {
    expect(deviceRanks({ current_rank: null, best_rank: 4 }, "desktop").now).toBeNull()
    expect(deviceRanks({ best_rank: 4 }, "desktop").now).toBe(4)
  })
  it("mobile reads only keyword.mobile and only a successful check", () => {
    expect(deviceRanks({ current_rank: 3 }, "mobile").now).toBeNull()
    expect(deviceRanks({ mobile: { last_scan_status: "error", current_rank: 5 } }, "mobile").now).toBeNull()
    expect(deviceRanks({ mobile: mobile(7, { prev_week_rank: 9, prev_month_rank: 12 }) }, "mobile")).toEqual({ now: 7, lastWeek: 9, lastMonth: 12 })
  })
})

describe("buildRankingSummary", () => {
  const kws = [
    { current_rank: 2, prev_week_rank: 4, prev_month_rank: 6, mobile: mobile(1, { prev_week_rank: 1 }) },
    { current_rank: 12, prev_week_rank: 10, mobile: mobile(15) },
    { current_rank: 30 },
    { current_rank: null },
  ]
  it("averages only known ranks and counts the bands", () => {
    const s = buildRankingSummary(kws, "desktop")
    expect(s.total).toBe(4)
    expect(s.avgNow.desktop).toBeCloseTo((2 + 12 + 30) / 3)
    expect(s.avgNow.mobile).toBeCloseTo(8)
    expect(s.bands.map((b) => b.count)).toEqual([1, 0, 1, 1, 0])
  })
  it("improved / dropped / new use last week; a keyword with no last-week rank is new, not a change", () => {
    const s = buildRankingSummary(kws, "desktop")
    expect(s).toMatchObject({ improved: 1, dropped: 1, fresh: 1 })
    expect(buildRankingSummary(kws, "mobile")).toMatchObject({ improved: 0, dropped: 0, fresh: 1 }) // 1 -> 1 is no change; 15 has no last week
  })
  it("week-over-week average only counts keywords that have both numbers", () => {
    const s = buildRankingSummary(kws, "desktop")
    // only the two keywords with both numbers: last week (4 + 10) / 2 = 7, now (2 + 12) / 2 = 7 (the 30 and the null are left out)
    expect(s.desktopDelta.text).toBe("No change vs last week")
    expect(buildRankingSummary([{ current_rank: 2, prev_week_rank: 5 }, { current_rank: 8, prev_week_rank: 9 }, { current_rank: 40 }], "desktop").desktopDelta).toEqual({ text: "▲ 2.0 better than last week", tone: "good" })
  })
  it("mobile-better counts only keywords checked on both devices", () => {
    const s = buildRankingSummary(kws, "desktop")
    expect(s.bothKnown).toBe(2)
    expect(s.mobileBetter).toBe(1)
  })
  it("an empty list gives nulls and zeros, never NaN", () => {
    const s = buildRankingSummary([], "desktop")
    expect(s.avgNow).toEqual({ desktop: null, mobile: null })
    expect(s.total).toBe(0)
    expect(weekDelta(null, 3).tone).toBe("muted")
  })
})

describe("linePoints", () => {
  it("skips unknown points and maps lower rank to the top", () => {
    expect(linePoints([null, 1, 10], 90, 28, 1, 10, 3)).toBe("45.0,3.0 90.0,25.0")
  })
})
