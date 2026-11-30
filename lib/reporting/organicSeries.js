import { isNum, monthIndex } from "@/lib/seoMetrics"
import { formatMonthLabel } from "@/components/dashboard/domain-overview/format"
import { reportRange } from "./ranges"

/**
 * The points a chart draws for the selected range and the baseline its cards compare with - ONE answer for both, so they always agree: the
 * first point is the baseline, the last point is the figure the cards show.
 *
 * Two saved sources exist for organic metrics: Odito's own snapshots (one per collection) and the provider's monthly history (one per month).
 *  - A snapshot as old as the range: the snapshots.
 *  - None that old, and a range of 90 days or more: the monthly history, with the current figure as its last point. The month is named as the baseline.
 *  - Otherwise there is no baseline; the snapshots inside the range are still drawn.
 */

const METRIC = { etv: "etv", count: "count", value: "estimated_paid_traffic_cost" }
const fmt = (d, options) => new Date(d).toLocaleDateString("en-US", { timeZone: "UTC", ...options })
const SHORT = { month: "short", day: "numeric" }
const LONG = { month: "short", day: "numeric", year: "numeric" }

const toPoint = (date, organic, over = {}) => ({
  key: new Date(date).toISOString().slice(0, 10),
  t: new Date(date).getTime(),
  label: fmt(date, SHORT),
  longLabel: fmt(date, LONG),
  organic,
  ...Object.fromEntries(Object.entries(METRIC).map(([k, f]) => [k, isNum(organic?.[f]) ? organic[f] : null])),
  ...over,
})

const monthPoint = (item) => {
  const start = new Date(Date.UTC(item.year, item.month - 1, 1))
  return toPoint(start, item, {
    key: `${item.year}-${String(item.month).padStart(2, "0")}`,
    label: formatMonthLabel(item.year, item.month),
    longLabel: fmt(start, { month: "long", year: "numeric" }),
    month: { year: item.year, month: item.month },
  })
}

/**
 * @param {{ range: string, comparison: object|null, history: object[]|null, current: { capturedAt: string|null, organic: object|null } }} input
 *   `comparison` = the `rank-overview` part of GET /seo-data/comparison; `history` = the monthly items; `current` = the figures the cards show
 * @returns {{ source: "snapshots"|"monthly", points: object[], baseline: { at: string|null, label: string|null, organic: object }|null }}
 */
export function buildOrganicSeries({ range, comparison, history, current }) {
  const r = reportRange(range)
  const now = current?.organic ? toPoint(current.capturedAt ?? comparison?.latest?.capturedAt ?? Date.now(), current.organic) : null

  const saved = (comparison?.series ?? []).map((s) => toPoint(s.capturedAt, s.values))
  // The last point is the figure the cards show (the same collection, read through the section).
  const snapshots = now ? [...saved.filter((p) => p.key < now.key), now] : saved
  if (comparison?.baseline) {
    return { source: "snapshots", points: snapshots, baseline: { at: comparison.baseline.capturedAt, label: null, organic: comparison.baseline.values } }
  }

  if (r.days >= 90 && Array.isArray(history) && history.length) {
    const anchor = new Date(now?.t ?? Date.now())
    const nowIndex = monthIndex(anchor.getUTCFullYear(), anchor.getUTCMonth() + 1)
    const wanted = nowIndex - (r.days === 365 ? 12 : 3)
    const months = history
      .filter((i) => Number.isInteger(i?.year) && Number.isInteger(i?.month))
      .map((item) => ({ item, at: monthIndex(item.year, item.month) }))
      .sort((a, b) => a.at - b.at)
    const base = months.findLast((m) => m.at <= wanted && (!now || m.at < nowIndex)) ?? null
    const from = base ? base.at : wanted
    // The month in progress is what the current figure stands for, so it is not drawn twice.
    const monthly = months.filter((m) => m.at >= from && (!now || m.at < nowIndex)).map((m) => monthPoint(m.item))
    const points = now ? [...monthly, now] : monthly
    if (base || points.length > snapshots.length) {
      return { source: "monthly", points, baseline: base ? { at: null, label: `vs. ${fmt(new Date(Date.UTC(base.item.year, base.item.month - 1, 1)), { month: "short", year: "numeric" })}`, organic: base.item } : null }
    }
  }
  return { source: "snapshots", points: snapshots, baseline: null }
}

/** What the points cover: "Nov 16, 2026 to Nov 25, 2026". */
export function seriesSpan(points) {
  if (!points?.length) return null
  if (points.length === 1) return points[0].longLabel
  return `${points[0].longLabel} to ${points[points.length - 1].longLabel}`
}
