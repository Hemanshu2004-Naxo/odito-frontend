import { formatDay } from "@/lib/history/compare"

/**
 * The date ranges every report offers, and how a comparison is labelled. One list, so every page and the server mean the same thing.
 * `tolerance` = how many days a saved baseline may be off the asked-for day and still be called "7 days ago"; further off, the label says its date.
 */
export const REPORT_RANGES = Object.freeze([
  Object.freeze({ value: "7d", label: "7 days", ago: "7 days ago", days: 7, tolerance: 1 }),
  Object.freeze({ value: "30d", label: "30 days", ago: "30 days ago", days: 30, tolerance: 2 }),
  Object.freeze({ value: "90d", label: "90 days", ago: "90 days ago", days: 90, tolerance: 5 }),
  Object.freeze({ value: "12m", label: "12 months", ago: "12 months ago", days: 365, tolerance: 15 }),
])
export const DEFAULT_REPORT_RANGE = "30d"

export const isReportRange = (v) => REPORT_RANGES.some((r) => r.value === v)
export const reportRange = (v) => REPORT_RANGES.find((r) => r.value === v) ?? REPORT_RANGES.find((r) => r.value === DEFAULT_REPORT_RANGE)

const DAY_MS = 86_400_000
const utcDay = (d) => Math.floor(new Date(d).getTime() / DAY_MS)

/** "vs. 7 days ago", or "vs. Oct 29, 2026" when the saved baseline is really from another day. */
export function comparisonLabel(range, baselineAt, now = Date.now()) {
  const r = reportRange(range)
  const at = new Date(baselineAt)
  if (!baselineAt || Number.isNaN(at.getTime())) return `vs. ${r.ago}`
  const age = utcDay(now) - utcDay(at)
  return Math.abs(age - r.days) <= r.tolerance ? `vs. ${r.ago}` : `vs. ${formatDay(at)}`
}
