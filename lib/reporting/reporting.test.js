import { describe, expect, test } from "vitest"
import { describeDelta } from "./delta"
import { comparisonLabel } from "./ranges"
import { buildOrganicSeries } from "./organicSeries"

describe("describeDelta", () => {
  test("up and good, with the signed change and percentage", () => {
    expect(describeDelta({ current: 45, previous: 33 })).toEqual({ state: "up", abs: 12, text: "+12 (+36%)", tone: "good" })
  })
  test("the arrow follows the value, the tone follows the metric", () => {
    expect(describeDelta({ current: 3, previous: 1, good: "down" })).toMatchObject({ state: "up", tone: "bad" })
    expect(describeDelta({ current: 1, previous: 3, good: "down" })).toMatchObject({ state: "down", tone: "good" })
    expect(describeDelta({ current: 1, previous: 3, good: null })).toMatchObject({ state: "down", tone: "neutral" })
  })
  test("a change too small for the figure's precision is no change, never −0 (−1.4%)", () => {
    expect(describeDelta({ current: 5.52, previous: 5.6 })).toMatchObject({ state: "flat", text: null, tone: "neutral" })
    expect(describeDelta({ current: 12.34, previous: 12.3, digits: 1 })).toMatchObject({ state: "flat" })
    expect(describeDelta({ current: 12.4, previous: 12.3, digits: 1 })).toMatchObject({ state: "up" })
  })
  test("unknown on either side is 'none' (no comparison), a real zero is compared", () => {
    expect(describeDelta({ current: 5, previous: null }).state).toBe("none")
    expect(describeDelta({ current: undefined, previous: 5 }).state).toBe("none")
    expect(describeDelta({ current: 4, previous: 0 })).toMatchObject({ state: "up", text: "+4" }) // no percentage of zero
  })
  test("ranks and scores without a percentage; money prefix; large numbers compact; tiny percentages", () => {
    expect(describeDelta({ current: 352, previous: 360, percent: false }).text).toBe("−8")
    expect(describeDelta({ current: 45, previous: 50, prefix: "$" }).text).toBe("−$5 (−10%)")
    expect(describeDelta({ current: 120_000, previous: 100_000 }).text).toBe("+20K (+20%)")
    expect(describeDelta({ current: 100_003, previous: 100_000 }).text).toBe("+3 (<0.1%)")
  })
})

describe("comparisonLabel", () => {
  const now = Date.parse("2026-11-25T12:00:00Z")
  test("'vs. 7 days ago' when the baseline is from about that day, its date when it is not", () => {
    expect(comparisonLabel("7d", "2026-11-18T05:00:00Z", now)).toBe("vs. 7 days ago")
    expect(comparisonLabel("7d", "2026-11-17T05:00:00Z", now)).toBe("vs. 7 days ago")
    expect(comparisonLabel("7d", "2026-11-10T05:00:00Z", now)).toBe("vs. Nov 10, 2026")
    expect(comparisonLabel("30d", "2026-10-26T05:00:00Z", now)).toBe("vs. 30 days ago")
    expect(comparisonLabel("12m", "2025-11-25T05:00:00Z", now)).toBe("vs. 12 months ago")
  })
})

describe("buildOrganicSeries: the chart and the cards use one baseline", () => {
  const current = { capturedAt: "2026-11-25T12:55:00Z", organic: { etv: 6, count: 17 } }
  const part = (baseline, series) => ({ latest: { capturedAt: current.capturedAt, values: current.organic }, baseline, series, history: 3 })

  test("a saved snapshot as old as the range: the chart runs from it to the current figures", () => {
    const b = { capturedAt: "2026-11-18T05:00:00Z", values: { etv: 5, count: 17 } }
    const s = buildOrganicSeries({ range: "7d", comparison: part(b, [b, { capturedAt: "2026-11-20T09:00:00Z", values: { etv: 5.6, count: 17 } }, { capturedAt: current.capturedAt, values: current.organic }]), history: null, current })
    expect(s.source).toBe("snapshots")
    expect(s.points.map((p) => p.etv)).toEqual([5, 5.6, 6])
    expect(s.points[0].etv).toBe(s.baseline.organic.etv)
    expect(s.points.at(-1).etv).toBe(current.organic.etv)
  })

  test("12 months without a snapshot that old: the monthly history, named month as the baseline, ending at today's figures", () => {
    const history = [{ year: 2025, month: 11, etv: 2, count: 10 }, { year: 2026, month: 6, etv: 4, count: 12 }, { year: 2026, month: 11, etv: 99, count: 99 }]
    const s = buildOrganicSeries({ range: "12m", comparison: part(null, []), history, current })
    expect(s.source).toBe("monthly")
    expect(s.baseline.label).toBe("vs. Nov 2025")
    expect(s.points.map((p) => p.etv)).toEqual([2, 4, 6]) // the month in progress is the current figure, not drawn twice
  })

  test("a short range with nothing that old: no baseline (the cards say 'No comparison data'), the saved points are still drawn", () => {
    const s = buildOrganicSeries({ range: "30d", comparison: part(null, [{ capturedAt: "2026-11-20T09:00:00Z", values: { etv: 5 } }]), history: [{ year: 2025, month: 1, etv: 1 }], current })
    expect(s.baseline).toBeNull()
    expect(s.points.map((p) => p.etv)).toEqual([5, 6])
  })
})
