/**
 * PURE rules for the Keyword ranking overview (design reference "Rankings & traffic — Keyword ranking"): the key-number boxes, the
 * navy summary band and the position distribution. Everything is read from the tracked-keyword LIST that is already loaded (no request):
 * the current rank, last week's, last month's and — for mobile — the same three from `keyword.mobile`. A rank that is not known is null and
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
 * One keyword's ranks for a device: { now, lastWeek, lastMonth }. Desktop reads the long-standing top-level fields (a legacy document
 * with no `current_rank` at all falls back to best / rank, but an explicit null stays null); mobile reads ONLY `keyword.mobile`
 * and counts only a successful check.
 */
export function deviceRanks(keyword, device) {
  if (device === "mobile") {
    const m = keyword?.mobile
    const ok = m && m.last_scan_status === "ok"
    return { now: ok && isNum(m.current_rank) ? m.current_rank : null, lastWeek: isNum(m?.prev_week_rank) ? m.prev_week_rank : null, lastMonth: isNum(m?.prev_month_rank) ? m.prev_month_rank : null }
  }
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
 * Everything the overview shows for a list of tracked keywords and a device.
 * `trend` = the average position at the three points the list has (last month → last week → now), per device.
 */
export function buildRankingSummary(keywords, device = "desktop") {
  const list = Array.isArray(keywords) ? keywords : []
  const ranks = { desktop: list.map((k) => deviceRanks(k, "desktop")), mobile: list.map((k) => deviceRanks(k, "mobile")) }
  const own = ranks[device]

  const avgNow = { desktop: avg(ranks.desktop.map((r) => r.now)), mobile: avg(ranks.mobile.map((r) => r.now)) }
  // Week-over-week only over keywords that have BOTH numbers, so a new keyword never skews the comparison.
  const weekly = (dev) => {
    const both = ranks[dev].filter((r) => isNum(r.now) && isNum(r.lastWeek))
    return { prev: avg(both.map((r) => r.lastWeek)), now: avg(both.map((r) => r.now)), n: both.length }
  }
  const wd = weekly("desktop")
  const wm = weekly("mobile")

  let improved = 0
  let dropped = 0
  let fresh = 0
  for (const r of own) {
    if (!isNum(r.now)) continue
    if (!isNum(r.lastWeek)) fresh++
    else if (r.now < r.lastWeek) improved++
    else if (r.now > r.lastWeek) dropped++
  }

  const bands = BANDS.map((b) => ({ ...b, count: own.filter((r) => bandOf(r.now) === b.key).length }))
  const trend = (dev) => [avg(ranks[dev].map((r) => r.lastMonth)), avg(ranks[dev].map((r) => r.lastWeek)), avg(ranks[dev].map((r) => r.now))]
  const mobileBetter = list.filter((k) => {
    const d = deviceRanks(k, "desktop").now
    const m = deviceRanks(k, "mobile").now
    return isNum(d) && isNum(m) && m < d
  }).length
  const bothKnown = list.filter((k) => isNum(deviceRanks(k, "desktop").now) && isNum(deviceRanks(k, "mobile").now)).length

  return {
    total: list.length,
    avgNow,
    desktopDelta: weekDelta(wd.prev, wd.now),
    mobileDelta: weekDelta(wm.prev, wm.now),
    improved,
    dropped,
    fresh,
    bands,
    trend: { desktop: trend("desktop"), mobile: trend("mobile") },
    mobileBetter,
    bothKnown,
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
