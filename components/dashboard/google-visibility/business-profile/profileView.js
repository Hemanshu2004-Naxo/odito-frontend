/**
 * Pure helpers behind the Business Profile page (design reference "Google data — Business Profile"): the five boxes, the monthly table
 * and the profile-completeness list. They are worked out from what the page already fetched (details, rating, trends, media) —
 * nothing is requested here and nothing is invented: what Google did not return is a dash or left out, never a 0 or a "complete".
 *
 * NOT here, because no endpoint reports it: days since the last post, unanswered Q&A, the booking link, the services list, "last photo added".
 */

export const MISSING = "—"

const isNum = (v) => typeof v === "number" && Number.isFinite(v)
export const formatCount = (n) => (isNum(n) ? Math.round(n).toLocaleString("en-US") : MISSING)

/** The five boxes' accent colours (CSS tokens). */
export const ACCENT = Object.freeze({ rating: "var(--fair)", views: "var(--blue)", clicks: "var(--indigo)", calls: "var(--good)", directions: "var(--violet)" })

/** Second half of the fetched range against the first half, summed over `keys`. null when there is nothing to compare. */
export function halfTrend(series, keys) {
  if (!Array.isArray(series) || series.length < 2) return null
  const mid = Math.floor(series.length / 2)
  const sum = (from, to) => {
    let t = 0
    for (let i = from; i < to; i++) for (const k of keys) t += series[i]?.[k] || 0
    return t
  }
  const first = sum(0, mid)
  const second = sum(mid, series.length)
  if (first <= 0) return second > 0 ? { pct: 100, good: true } : null
  const pct = ((second - first) / first) * 100
  return { pct, good: pct >= 0 }
}

/** "▲ 12% vs first half". */
export function deltaText(trend) {
  if (!trend) return null
  const size = Math.abs(trend.pct)
  if (size < 0.05) return { text: "No change vs first half", good: null }
  return { text: `${trend.pct >= 0 ? "▲" : "▼"} ${size.toFixed(size >= 10 ? 0 : 1)}% vs first half`, good: trend.good }
}

/** Searches + Maps views together ("Profile views"). */
export const profileViews = (totals) => (totals && (isNum(totals.search) || isNum(totals.maps)) ? (totals.search || 0) + (totals.maps || 0) : null)

/** Total actions in the range (website clicks + calls + directions + bookings) for the "N actions" badge. */
export const totalActions = (totals) => (totals ? ["clicks", "calls", "directions", "bookings"].reduce((t, k) => t + (isNum(totals[k]) ? totals[k] : 0), 0) : null)

/** Reviews waiting for a reply = reviews stored in Odito minus the ones with a reply. null when either figure is missing or review access is restricted. */
export function awaitingReply(rating) {
  if (!rating || rating.available === false) return null
  const stored = isNum(rating.syncedReviewCount) ? rating.syncedReviewCount : isNum(rating.totalReviewCount) ? rating.totalReviewCount : null
  if (stored === null || !isNum(rating.repliedCount)) return null
  return Math.max(0, stored - rating.repliedCount)
}

export const MONTH_COLUMNS = Object.freeze([
  { key: "search", label: "Search views", color: "var(--blue)" },
  { key: "maps", label: "Maps views", color: "var(--accent-cyan)" },
  { key: "clicks", label: "Website clicks", color: "var(--indigo)" },
  { key: "calls", label: "Calls", color: "var(--good)" },
  { key: "directions", label: "Directions", color: "var(--violet)" },
])

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/**
 * The last `count` calendar months of the daily series, newest first. Each cell is that month's total and its width against the best month of
 * that column. The month in progress is marked (`partial`) so a small number is not read as a drop.
 * @param {{ date: string }[]} series  daily rows { date: "YYYY-MM-DD", search, maps, clicks, calls, directions }
 */
export function monthlyRows(series, { count = 5, today = new Date() } = {}) {
  if (!Array.isArray(series) || !series.length) return []
  const by = new Map()
  for (const row of series) {
    const m = /^(\d{4})-(\d{2})/.exec(String(row?.date || ""))
    if (!m) continue
    const key = `${m[1]}-${m[2]}`
    const acc = by.get(key) || { key, year: Number(m[1]), month: Number(m[2]) - 1, days: 0 }
    acc.days += 1
    for (const c of MONTH_COLUMNS) acc[c.key] = (acc[c.key] || 0) + (isNum(row[c.key]) ? row[c.key] : 0)
    by.set(key, acc)
  }
  const months = [...by.values()].sort((a, b) => (a.key < b.key ? -1 : 1)).slice(-count)
  const nowKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`
  const best = Object.fromEntries(MONTH_COLUMNS.map((c) => [c.key, Math.max(0, ...months.map((m) => m[c.key] || 0))]))
  return months
    .map((m) => ({
      key: m.key,
      label: `${MONTH_NAMES[m.month]} ${m.year}`,
      partial: m.key === nowKey,
      cells: MONTH_COLUMNS.map((c) => ({ key: c.key, color: c.color, value: m[c.key] || 0, width: best[c.key] > 0 ? Math.round(((m[c.key] || 0) / best[c.key]) * 100) : 0 })),
    }))
    .reverse()
}

/**
 * Profile completeness from what the profile reports. Every item is something Odito can actually read; an item whose data is missing is left
 * out of the list instead of counted as done or missing.
 * @returns {{ items: { key: string, name: string, status: "ok"|"part"|"miss", detail: string }[], percent: number | null }}
 */
export function completeness({ details, mediaTotal } = {}) {
  if (!details) return { items: [], percent: null }
  const items = []
  const add = (key, name, status, detail) => items.push({ key, name, status, detail })

  const hours = Array.isArray(details.regularHours) ? details.regularHours : []
  const days = new Set(hours.map((p) => p.openDay).filter(Boolean)).size
  // Google leaves a closed day out of the list, so fewer than 7 days is a real schedule, not an incomplete one.
  add("hours", "Business hours", days > 0 ? "ok" : "miss", days > 0 ? `Open ${days} day${days === 1 ? "" : "s"} a week` : "No opening hours on the profile")

  const phone = Boolean(details.phone), website = Boolean(details.website)
  add("contact", "Phone and website", phone && website ? "ok" : phone || website ? "part" : "miss",
    phone && website ? "Both added" : phone ? "Phone added, website missing" : website ? "Website added, phone missing" : "Neither is on the profile")

  const secondary = Array.isArray(details.secondaryCategories) ? details.secondaryCategories.length : 0
  add("categories", "Categories", details.primaryCategory ? (secondary > 0 ? "ok" : "part") : "miss",
    details.primaryCategory ? (secondary > 0 ? `${details.primaryCategory}, plus ${secondary} more` : `${details.primaryCategory} only; add other categories that fit`) : "No main category set")

  const len = typeof details.description === "string" ? details.description.trim().length : 0
  add("description", "Description", len >= 250 ? "ok" : len > 0 ? "part" : "miss",
    len > 0 ? `${len} of 750 characters used${len < 250 ? "; a fuller description helps" : ""}` : "No description on the profile")

  const hasAddress = Boolean(details.address), hasArea = Boolean(details.serviceArea)
  add("address", "Address", hasAddress ? "ok" : hasArea ? "part" : "miss",
    hasAddress ? "Storefront address set" : hasArea ? "Service area only, no storefront address" : "No address or service area")

  if (typeof details.hasVoiceOfMerchant === "boolean") {
    add("verified", "Verified by Google", details.hasVoiceOfMerchant ? "ok" : "miss", details.hasVoiceOfMerchant ? "Verified" : "Not verified yet")
  }

  if (isNum(mediaTotal)) {
    add("photos", "Photos", mediaTotal >= 5 ? "ok" : mediaTotal > 0 ? "part" : "miss",
      mediaTotal > 0 ? `${mediaTotal} photo${mediaTotal === 1 ? "" : "s"} on the profile${mediaTotal < 5 ? "; add a few more" : ""}` : "No photos yet")
  }

  const score = items.reduce((t, i) => t + (i.status === "ok" ? 1 : i.status === "part" ? 0.5 : 0), 0)
  return { items, percent: items.length ? Math.round((score / items.length) * 100) : null }
}

/** CSV of the monthly table: one row per month. */
export function monthlyToCsv(rows, csvCell) {
  const line = (cells) => cells.map(csvCell).join(",")
  const head = line(["Month", ...MONTH_COLUMNS.map((c) => c.label), "Month in progress"])
  return [head, ...rows.map((r) => line([r.label, ...r.cells.map((c) => c.value), r.partial ? "yes" : "no"]))].join("\r\n")
}
