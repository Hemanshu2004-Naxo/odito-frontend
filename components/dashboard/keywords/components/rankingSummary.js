/**
 * PURE rules for the Keyword ranking overview (design reference "Rankings & traffic — Keyword ranking"): the key-number boxes, the
 * navy summary band and the position distribution. Everything is read from the tracked-keyword LIST that is already loaded (no request):
 * the current position, last week's and last month's (one position per keyword). A rank that is not known is null and
 * is never averaged, counted in a band or compared (null is never rank 0).
 */

const isNum = (v) => typeof v === "number" && Number.isFinite(v)

/** The five position bands of the reference (inclusive bounds). */
export const BANDS = Object.freeze([
  { key: "b1", label: "Top 3", sub: "Positions 1–3", min: 1, max: 3, color: "var(--good)", ink: "#FFFFFF" },
  { key: "b2", label: "4–10", sub: "Rest of page 1", min: 4, max: 10, color: "var(--blue)", ink: "#FFFFFF" },
  { key: "b3", label: "11–20", sub: "Page 2 · quick wins", min: 11, max: 20, color: "var(--fair)", ink: "var(--ink)" },
  { key: "b4", label: "21–50", sub: "Pages 3–5", min: 21, max: 50, color: "var(--poor)", ink: "#FFFFFF" },
  { key: "b5", label: "51–100", sub: "Deep in results", min: 51, max: 100, color: "#991B1B", ink: "#FFFFFF" },
])

/** Which band a rank sits in (null when the rank is unknown). */
export function bandOf(rank) {
  if (!isNum(rank)) return null
  return BANDS.find((b) => rank >= b.min && rank <= b.max)?.key ?? (rank > 100 ? "b5" : null)
}

/** Position-chip colours (reference): #1–3 green, #4–10 blue, #11–20 yellow, #21+ red. */
export function chipBand(rank) {
  if (!isNum(rank)) return null
  if (rank <= 3) return "good"
  if (rank <= 10) return "blue"
  if (rank <= 20) return "fair"
  return "poor"
}

/**
 * One keyword's single position: { now, lastWeek, lastMonth }. Odito tracks ONE position per keyword (one organic check, Google's default
 * desktop results) since 2026-12-04; it is stored in the long-standing top-level fields, so older checks are part of the same history.
 * A legacy document with no `current_rank` at all falls back to best / rank, but an explicit null stays null. Old `keyword.mobile` data
 * is kept in the database but never read here.
 */
export function positionRanks(keyword) {
  const now = "current_rank" in (keyword ?? {}) ? keyword.current_rank : (keyword?.best_rank ?? keyword?.rank ?? null)
  return { now: isNum(now) ? now : null, lastWeek: isNum(keyword?.prev_week_rank) ? keyword.prev_week_rank : null, lastMonth: isNum(keyword?.prev_month_rank) ? keyword.prev_month_rank : null }
}

const avg = (values) => {
  const v = values.filter(isNum)
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
}

/** "▲ 1.2 better than last week" and its tone; null `prev` = no data. */
export function weekDelta(prev, now) {
  if (!isNum(prev) || !isNum(now)) return { text: "No data last week", tone: "muted" }
  const d = prev - now
  if (Math.abs(d) < 0.05) return { text: "No change vs last week", tone: "muted" }
  return d > 0 ? { text: `▲ ${d.toFixed(1)} better than last week`, tone: "good" } : { text: `▼ ${Math.abs(d).toFixed(1)} worse than last week`, tone: "poor" }
}

/**
 * Everything the overview shows for a list of tracked keywords, from the single position.
 * `trend` = the average position at the three points the list has (last month → last week → now).
 */
export function buildRankingSummary(keywords) {
  const list = Array.isArray(keywords) ? keywords : []
  const ranks = list.map(positionRanks)

  // Week-over-week only over keywords that have BOTH numbers, so a new keyword never skews the comparison.
  const both = ranks.filter((r) => isNum(r.now) && isNum(r.lastWeek))

  let improved = 0
  let dropped = 0
  let fresh = 0
  for (const r of ranks) {
    if (!isNum(r.now)) continue
    if (!isNum(r.lastWeek)) fresh++
    else if (r.now < r.lastWeek) improved++
    else if (r.now > r.lastWeek) dropped++
  }

  return {
    total: list.length,
    avgNow: avg(ranks.map((r) => r.now)),
    weekDelta: weekDelta(avg(both.map((r) => r.lastWeek)), avg(both.map((r) => r.now))),
    improved,
    dropped,
    fresh,
    bands: BANDS.map((b) => ({ ...b, count: ranks.filter((r) => bandOf(r.now) === b.key).length })),
    trend: [avg(ranks.map((r) => r.lastMonth)), avg(ranks.map((r) => r.lastWeek)), avg(ranks.map((r) => r.now))],
  }
}

/** SVG polyline points for `values` (null skipped), x spread over `w`, y mapped lo..hi (lower rank = higher on the chart). */
export function linePoints(values, w, h, lo, hi, pad = 3) {
  const n = values.length
  const pts = []
  values.forEach((v, i) => {
    if (!isNum(v)) return
    const y = pad + ((Math.min(Math.max(v, lo), hi) - lo) / (hi - lo || 1)) * (h - pad * 2)
    pts.push(`${(n === 1 ? 0 : (i * w) / (n - 1)).toFixed(1)},${y.toFixed(1)}`)
  })
  return pts.join(" ")
}
