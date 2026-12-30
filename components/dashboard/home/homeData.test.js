import { describe, it, expect } from "vitest"
import {
  scoreOf, formatCompact, changeLabel, sumKey, halfOverHalf, weeklyBuckets, linePath, mapAiBots,
  topChannels, deviceShares, trackedKeywordRows, rankChangeLabel, startHereItems, greeting,
} from "./homeData"

describe("homeData: never invents a value", () => {
  it("scoreOf reads a number or { score }, else null", () => {
    expect(scoreOf(42)).toBe(42)
    expect(scoreOf({ score: 7 })).toBe(7)
    expect(scoreOf({ status: "ok" })).toBeNull()
    expect(scoreOf(undefined)).toBeNull()
  })

  it("formatCompact / changeLabel", () => {
    expect(formatCompact(null)).toBe("—")
    expect(formatCompact(3240)).toBe("3,240")
    expect(formatCompact(60100)).toBe("60.1K")
    expect(formatCompact(2_100_000)).toBe("2.1M")
    expect(changeLabel(12.4)).toBe("↑ 12%")
    expect(changeLabel(-3.6)).toBe("↓ 4%")
    expect(changeLabel(0.2)).toBe("No change")
    expect(changeLabel(null)).toBeNull()
  })

  it("sumKey ignores non-numbers and is null when nothing is known", () => {
    expect(sumKey([{ a: 1 }, { a: 2 }, { a: null }], "a")).toBe(3)
    expect(sumKey([{ b: 1 }], "a")).toBeNull()
    expect(sumKey([], "a")).toBeNull()
  })

  it("halfOverHalf compares the second half with the first, null when it can't", () => {
    expect(halfOverHalf([{ v: 10 }, { v: 10 }, { v: 15 }, { v: 15 }], "v")).toBe(50)
    expect(halfOverHalf([{ v: 0 }, { v: 0 }, { v: 5 }, { v: 5 }], "v")).toBeNull()
    expect(halfOverHalf([{ v: 1 }], "v")).toBeNull()
  })

  it("weeklyBuckets sums 7-day chunks, newest last", () => {
    const series = Array.from({ length: 14 }, (_, i) => ({ date: `2026-10-${String(i + 1).padStart(2, "0")}`, calls: 1 }))
    const w = weeklyBuckets(series, ["calls"])
    expect(w).toHaveLength(2)
    expect(w.map((b) => b.values.calls)).toEqual([7, 7])
    expect(w[0].label).toBe("Oct 1")
  })

  it("linePath spans the width and stays inside the box", () => {
    expect(linePath([], 100, 50)).toBe("")
    expect(linePath([0, 10], 100, 50)).toBe("M0.0 40.0 L100.0 10.0")
  })

  it("mapAiBots: only 'fail' is blocked, missing statuses stay unknown", () => {
    const r = mapAiBots({ gptbot: "pass", claudebot: { status: "Optimized" }, perplexitybot: "fail", llms_txt: "fail" })
    expect(r.rows.map((b) => b.canRead)).toEqual([true, true, false, null, null])
    expect([r.allowed, r.known, r.llms]).toEqual([2, 3, "missing"])
    expect(mapAiBots({}).llms).toBeNull()
  })

  it("topChannels / deviceShares", () => {
    expect(topChannels([{ label: "A", sessions: 1 }, { label: "B", sessions: 9 }, { label: "C" }]).map((c) => c.label)).toEqual(["B", "A"])
    const d = deviceShares([{ key: "mobile", label: "Mobile", value: 63 }, { key: "desktop", label: "Desktop", value: 37 }])
    expect(d.total).toBe(100)
    expect(d.rows[0]).toMatchObject({ key: "mobile", percent: 63 })
    expect(deviceShares([])).toEqual({ total: null, rows: [] })
  })

  it("trackedKeywordRows: ranked first, a present-but-null rank stays unranked", () => {
    const rows = trackedKeywordRows([
      { keyword: "b", current_rank: null, best_rank: 3 },
      { keyword: "a", current_rank: 14, last_scan_rank: 19, maps_rank: 2, mobile: { current_rank: 17, prev_scan_rank: 21 } },
    ])
    expect(rows.map((r) => r.keyword)).toEqual(["a", "b"])
    expect(rows[0]).toMatchObject({ position: 14, change: 5, maps: 2 })
    expect(rows[1].maps).toBeNull()
    expect(rows[0]).not.toHaveProperty("mobile")
    expect(rows[1].position).toBeNull()
    expect(rankChangeLabel(5)).toEqual({ text: "↑5", good: true })
    expect(rankChangeLabel(-4)).toEqual({ text: "↓4", good: false })
    expect(rankChangeLabel(null)).toEqual({ text: "—", good: null })
  })

  it("startHereItems: only from real findings, critical first, at most three", () => {
    expect(startHereItems({})).toEqual([])
    const items = startHereItems({
      fixFirst: [{ id: "x", severity: "warning", title: "Lost 50 keywords", why: "w", cta: { href: "/app/organic-keywords", label: "See keywords" } }],
      mobileSpeed: 38,
      bots: { known: 5, allowed: 5, llms: "missing" },
      geo: 8,
    })
    expect(items.map((i) => i.id)).toEqual(["mobile-speed", "llms", "geo"])
    expect(startHereItems({ mobileSpeed: 90, bots: { known: 5, allowed: 5, llms: "present" }, geo: 80 })).toEqual([])
  })

  it("greeting follows the clock", () => {
    expect(greeting(new Date(2026, 0, 1, 8))).toBe("Good morning")
    expect(greeting(new Date(2026, 0, 1, 14))).toBe("Good afternoon")
    expect(greeting(new Date(2026, 0, 1, 20))).toBe("Good evening")
  })
})
