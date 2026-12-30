/**
 * Pure helpers behind the Search Console page (design reference "Google data — Search Console"): the four metric boxes that drive the chart,
 * the CTR / position colour bands, the one-line "quick opportunity" hint on a row, and the rows of the Queries / Pages / Devices / Countries
 * table (also the CSV). Everything is worked out from the data the page already fetched — no request, nothing invented: a figure the API did not
 * return is a dash, never a 0.
 */

import { formatCountryLabel, formatDeviceLabel } from "@/lib/searchConsoleFormatters"

export const MISSING = "—"

/** key -> label, accent colour (CSS), and how its daily value is printed. `ctr` is a fraction (0.036 = 3.6%). */
export const METRICS = Object.freeze({
  clicks: { label: "Clicks", chartTitle: "Clicks per day", accent: "var(--blue)", sub: "Visits from Google Search" },
  impressions: { label: "Impressions", chartTitle: "Impressions per day", accent: "var(--violet)", sub: "Times you were shown" },
  ctr: { label: "Click-through rate", chartTitle: "Click-through rate per day", accent: "var(--good)", sub: "Clicks ÷ impressions" },
  position: { label: "Average position", chartTitle: "Average position per day", accent: "var(--fair)", sub: "Across all queries" },
})
export const METRIC_ORDER = Object.freeze(["clicks", "impressions", "ctr", "position"])

export const RANGE_OPTIONS = Object.freeze([
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "365", label: "12 months" },
])

export const TABS = Object.freeze([
  { value: "queries", label: "Queries", column: "Query" },
  { value: "pages", label: "Pages", column: "Page" },
  { value: "devices", label: "Devices", column: "Device" },
  { value: "countries", label: "Countries", column: "Country" },
])

const isNum = (v) => typeof v === "number" && Number.isFinite(v)

/** 89,000 -> "89K", 1,250,000 -> "1.3M", 3,240 -> "3,240" (the reference prints impressions compactly, clicks in full). */
export function compact(n) {
  if (!isNum(n)) return MISSING
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 10_000) return `${Math.round(n / 1000)}K`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`
  return String(Math.round(n))
}

/** The value a metric box / chart axis prints. */
export function formatMetric(key, value) {
  if (!isNum(value)) return MISSING
  if (key === "ctr") return `${(value * 100).toFixed(1)}%`
  if (key === "position") return value.toFixed(1)
  if (key === "impressions") return compact(value)
  return Math.round(value).toLocaleString("en-US")
}

/**
 * The line under a box's number. The API gives one range; the change is the second half of it against the first half (lib/searchConsoleTrends),
 * so it says that instead of claiming a previous-period comparison it does not have.
 * @returns {{ text: string, good: boolean | null } | null}
 */
export function deltaFor(kpi) {
  if (!kpi || !isNum(kpi.trend)) return null
  const size = Math.abs(kpi.trend)
  if (size < 0.05) return { text: "No change vs first half", good: null }
  const good = kpi.trendDirection === "up"
  const arrow = kpi.trend >= 0 ? "▲" : "▼"
  const tail = kpi.key === "position" ? (good ? "better" : "worse") : "vs first half"
  return { text: `${arrow} ${size.toFixed(size >= 10 ? 0 : 1)}% ${tail}`, good }
}

/** CTR band from the reference legend: 3%+ green, 1–3% yellow, under 1% red. */
export function ctrTone(ctr) {
  if (!isNum(ctr)) return null
  if (ctr >= 0.03) return "good"
  if (ctr >= 0.01) return "fair"
  return "poor"
}

/** Position text colour: top 3 green, page 1 blue, page 2 amber, beyond red. */
export function positionClass(position) {
  if (!isNum(position)) return "text-text-faint"
  if (position <= 3) return "text-good-ink"
  if (position <= 10) return "text-blue-ink"
  if (position <= 20) return "text-fair-ink"
  return "text-poor-ink"
}

/** The reference's yellow hint: a lot of searches but few clicks, or a lot of searches and not on page 1 yet. */
export function opportunityTip({ impressions, ctr, position }) {
  if (!isNum(impressions) || impressions < 4000) return ""
  if (isNum(ctr) && isNum(position) && ctr < 0.02 && position <= 12) return "Shown often, few clicks: rewrite the title and description"
  if (isNum(position) && position > 12) return "Lots of searches: move it onto page 1"
  return ""
}

/** "https://example.com/blog/?x=1" -> "/blog/?x=1". Anything that is not a URL is returned as it came. */
export function pagePath(url) {
  if (typeof url !== "string" || !url) return MISSING
  try {
    const u = new URL(url)
    return `${u.pathname}${u.search}` || "/"
  } catch {
    return url
  }
}

const rowOf = (label, raw, fullLabel) => ({
  key: String(fullLabel ?? label),
  label,
  title: String(fullLabel ?? label),
  clicks: isNum(raw?.clicks) ? raw.clicks : null,
  impressions: isNum(raw?.impressions) ? raw.impressions : null,
  ctr: isNum(raw?.ctr) ? raw.ctr : null,
  position: isNum(raw?.position) ? raw.position : null,
})

const byClicks = (a, b) => (b.clicks ?? -1) - (a.clicks ?? -1)

/**
 * The rows of one tab, biggest first. `sources` = { queries, pages, countries, devices } (the rows each endpoint returned).
 * @returns {{ key: string, label: string, title: string, clicks: number | null, impressions: number | null, ctr: number | null, position: number | null, tip: string }[]}
 */
export function buildTableRows(tab, sources = {}) {
  let rows
  if (tab === "pages") rows = (sources.pages || []).map((r) => rowOf(pagePath(r.page_url), r, r.page_url))
  else if (tab === "devices") rows = (sources.devices || []).map((r) => rowOf(formatDeviceLabel(r.dimension_value), r, r.dimension_value))
  else if (tab === "countries") rows = (sources.countries || []).map((r) => rowOf(formatCountryLabel(r.dimension_value), r, r.dimension_value))
  else rows = (sources.queries || []).map((r) => rowOf(String(r.dimension_value ?? MISSING), r))
  // The hint ("rewrite the title", "move it onto page 1") only makes sense for something you can edit or rank: a query or a page.
  const tips = tab === "pages" || !["devices", "countries"].includes(tab)
  return rows.sort(byClicks).map((r) => ({ ...r, tip: tips ? opportunityTip(r) : "" }))
}

/** CSV of the visible tab: header, then one line per row. A missing figure is an empty cell. */
export function tableToCsv(tab, rows, csvCell) {
  const column = TABS.find((t) => t.value === tab)?.column || "Name"
  const head = [column, "Clicks", "Impressions", "CTR (%)", "Average position"].map(csvCell).join(",")
  const body = rows.map((r) => [
    r.title,
    r.clicks,
    r.impressions,
    isNum(r.ctr) ? Math.round(r.ctr * 1000) / 10 : null,
    isNum(r.position) ? Math.round(r.position * 10) / 10 : null,
  ].map(csvCell).join(","))
  return [head, ...body].join("\r\n")
}
