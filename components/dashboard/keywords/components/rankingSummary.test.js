import { describe, it, expect } from "vitest"
import { BANDS, bandOf, buildRankingSummary, chipBand, positionRanks, linePoints, weekDelta } from "./rankingSummary"
import { comparePosition } from "./rankingComparison"

describe("bands", () => {
  it("5 bands, edges inclusive; unknown rank is no band", () => {
    expect(BANDS).toHaveLength(5)
    expect([1, 3, 4, 10, 11, 20, 21, 50, 51, 100].map(bandOf)).toEqual(["b1", "b1", "b2", "b2", "b3", "b3", "b4", "b4", "b5", "b5"])
    expect(bandOf(null)).toBeNull()
    expect(bandOf(undefined)).toBeNull()
    expect([2, 8, 15, 30].map(chipBand)).toEqual(["good", "blue", "fair", "poor"])
  })
})

describe("positionRanks", () => {
  it("an explicit null current_rank stays null (never falls back to best); a legacy doc without the field does", () => {
    expect(positionRanks({ current_rank: null, best_rank: 4 }).now).toBeNull()
    expect(positionRanks({ best_rank: 4 }).now).toBe(4)
  })
  it("reads the single position only; stored mobile data is ignored", () => {
    expect(positionRanks({ current_rank: 3, prev_week_rank: 5, prev_month_rank: 9, mobile: { last_scan_status: "ok", current_rank: 1, prev_week_rank: 1 } }))
      .toEqual({ now: 3, lastWeek: 5, lastMonth: 9 })
    expect(positionRanks({ current_rank: null, mobile: { last_scan_status: "ok", current_rank: 1 } }).now).toBeNull()
  })
})

describe("buildRankingSummary", () => {
  const kws = [
    { current_rank: 2, prev_week_rank: 4, prev_month_rank: 6, mobile: { last_scan_status: "ok", current_rank: 1 } },
    { current_rank: 12, prev_week_rank: 10 },
    { current_rank: 30 },
    { current_rank: null },
  ]
  it("one average position over known ranks only, and the bands", () => {
    const s = buildRankingSummary(kws)
    expect(s.total).toBe(4)
    expect(s.avgNow).toBeCloseTo((2 + 12 + 30) / 3)
    expect(s.bands.map((b) => b.count)).toEqual([1, 0, 1, 1, 0])
    expect(s).not.toHaveProperty("mobileBetter")
  })
  it("improved / dropped / new use last week; a keyword with no last-week rank is new, not a change", () => {
    expect(buildRankingSummary(kws)).toMatchObject({ improved: 1, dropped: 1, fresh: 1 })
  })
  it("week-over-week average only counts keywords that have both numbers", () => {
    // only the two keywords with both numbers: last week (4 + 10) / 2 = 7, now (2 + 12) / 2 = 7 (the 30 and the null are left out)
    expect(buildRankingSummary(kws).weekDelta.text).toBe("No change vs last week")
    expect(buildRankingSummary([{ current_rank: 2, prev_week_rank: 5 }, { current_rank: 8, prev_week_rank: 9 }, { current_rank: 40 }]).weekDelta).toEqual({ text: "▲ 2.0 better than last week", tone: "good" })
  })
  it("trend = last month -> last week -> now", () => {
    expect(buildRankingSummary([{ current_rank: 4, prev_week_rank: 6, prev_month_rank: 8 }]).trend).toEqual([8, 6, 4])
  })
  it("an empty list gives nulls and zeros, never NaN", () => {
    const s = buildRankingSummary([])
    expect(s.avgNow).toBeNull()
    expect(s.total).toBe(0)
    expect(weekDelta(null, 3).tone).toBe("muted")
  })
})

describe("comparison (saved history)", () => {
  it("compares the position with the server's desktop baseline (old desktop history = past position); mobile baselines are ignored", () => {
    const keywords = [{ keyword: "A", current_rank: 5 }, { keyword: "b", current_rank: 12 }, { keyword: "c", current_rank: null }]
    const baselines = { a: { desktop: { rank: 8 }, mobile: { rank: 1 } }, b: { desktop: { rank: 10 } }, c: { desktop: { rank: 3 } } }
    expect(comparePosition(keywords, baselines)).toEqual({ now: 8.5, before: 9, n: 2, improved: 1, dropped: 1 })
  })
})

describe("linePoints", () => {
  it("skips unknown points and maps lower rank to the top", () => {
    expect(linePoints([null, 1, 10], 90, 28, 1, 10, 3)).toBe("45.0,3.0 90.0,25.0")
  })
})
