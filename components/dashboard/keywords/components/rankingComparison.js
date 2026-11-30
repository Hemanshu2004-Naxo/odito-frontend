/**
 * PURE: the Keyword ranking cards against the start of the selected range, from GET /seo/rankings/:id/comparison (saved ranking history).
 * Averages compare the SAME keywords on both sides (those with a known position now and at the baseline), so adding a keyword never moves
 * the average. A position going DOWN in number is an improvement.
 */
import { deviceRanks } from "./rankingSummary"

const isNum = (v) => typeof v === "number" && Number.isFinite(v)
const avg = (values) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null)
const norm = (k) => String(k ?? "").toLowerCase().trim()

/** For one device: { now, before, n } averages over the keywords known at both ends, and how many improved / dropped. */
export function compareDevice(keywords, baselines, device) {
  const pairs = []
  for (const k of keywords ?? []) {
    const now = deviceRanks(k, device).now
    const before = baselines?.[norm(k.keyword)]?.[device]?.rank
    if (isNum(now) && isNum(before)) pairs.push([now, before])
  }
  return {
    now: avg(pairs.map((p) => p[0])),
    before: avg(pairs.map((p) => p[1])),
    n: pairs.length,
    improved: pairs.filter(([n, b]) => n < b).length,
    dropped: pairs.filter(([n, b]) => n > b).length,
  }
}

/** The band chart's points: average position per device after each day with a check, ending at the current list. */
export function bandPoints(comparison, summary) {
  const pts = (comparison?.points ?? []).map((p) => ({ date: p.date, desktop: isNum(p.desktop) ? p.desktop : null, mobile: isNum(p.mobile) ? p.mobile : null }))
  const now = { date: "now", desktop: summary?.avgNow?.desktop ?? null, mobile: summary?.avgNow?.mobile ?? null }
  return [...pts.filter((p) => p.date !== new Date().toISOString().slice(0, 10)), now]
}
