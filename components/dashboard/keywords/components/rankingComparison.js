/**
 * PURE: the Keyword ranking cards against the start of the selected range, from GET /seo/rankings/:id/comparison (saved ranking history).
 * Averages compare the SAME keywords on both sides (those with a known position now and at the baseline), so adding a keyword never moves
 * the average. A position going DOWN in number is an improvement.
 *
 * One position per keyword (2026-12-04). The comparison endpoint still groups saved history by device; the single position is its
 * `desktop` series (every earlier desktop check, and rows saved before devices existed), so old history keeps working. Mobile rows are ignored.
 */
import { positionRanks } from "./rankingSummary"

const isNum = (v) => typeof v === "number" && Number.isFinite(v)
const avg = (values) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null)
const norm = (k) => String(k ?? "").toLowerCase().trim()

/** { now, before, n } averages over the keywords known at both ends, and how many improved / dropped. */
export function comparePosition(keywords, baselines) {
  const pairs = []
  for (const k of keywords ?? []) {
    const now = positionRanks(k).now
    const before = baselines?.[norm(k.keyword)]?.desktop?.rank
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
