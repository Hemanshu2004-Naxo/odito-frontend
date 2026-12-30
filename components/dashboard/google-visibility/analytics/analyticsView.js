/**
 * Pure helpers behind the Analytics page (design reference "Google data — Analytics"): the channel boxes, the one-sentence summary, and the
 * rows of the Channels / Devices / Key actions / Landing pages tables. They are worked out from what the page already fetched (trends,
 * breakdowns, pages, conversions) — nothing is requested here and nothing is invented. A figure the API did not return is a dash, never 0.
 *
 * What GA4 gives us, and so what is NOT here: channels and devices are one date range (no per-channel change or sparkline), devices are
 * sessions only (no booking rate), landing pages carry users/views/engagement only (no average time, no per-page actions).
 */

export const MISSING = "—"

/** Channel / slice colours, in order (CSS tokens, so they follow the theme). The last slot is the grey "everything else" bucket. */
export const SLICE_COLORS = Object.freeze(["var(--good)", "var(--blue)", "var(--violet)", "var(--fair)", "var(--accent-cyan)", "var(--poor)", "var(--muted-pill)"])
export const sliceColor = (i) => SLICE_COLORS[Math.min(i, SLICE_COLORS.length - 1)]

export const RANGE_OPTIONS = Object.freeze([
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "365", label: "12 months" },
])
export const RANGE_PHRASE = Object.freeze({ 7: "Last 7 days", 30: "Last 30 days", 90: "Last 90 days", 365: "Last 12 months" })

const isNum = (v) => typeof v === "number" && Number.isFinite(v)
const sum = (rows, pick) => rows.reduce((t, r) => t + (isNum(pick(r)) ? pick(r) : 0), 0)
const pctOf = (part, total) => (isNum(part) && total > 0 ? (part / total) * 100 : null)

export const formatCount = (n) => (isNum(n) ? Math.round(n).toLocaleString("en-US") : MISSING)
export const formatShare = (p) => (isNum(p) ? `${p >= 10 ? Math.round(p) : p.toFixed(1)}%` : MISSING)
export const formatRate = (r) => (isNum(r) ? `${(r * 100).toFixed(1)}%` : MISSING)

/** Channels, biggest first, each with its share of all visitors. `channels` = breakdowns.channels. */
export function channelRows(channels = []) {
  const rows = channels.filter((c) => c && c.label)
  const total = sum(rows, (c) => c.users)
  return rows
    .map((c) => ({
      key: String(c.key ?? c.label),
      label: c.label,
      users: isNum(c.users) ? c.users : null,
      sessions: isNum(c.sessions) ? c.sessions : null,
      engagementRate: isNum(c.engagementRate) ? c.engagementRate : null,
      conversions: isNum(c.conversions) ? c.conversions : null,
      share: pctOf(c.users, total),
    }))
    .sort((a, b) => (b.users ?? -1) - (a.users ?? -1))
    .map((c, i) => ({ ...c, color: sliceColor(i) }))
}

/** The top four channels as the boxes next to "Visitors"; the rest are summed into "Other channels" so the boxes still add up. */
export function channelBoxes(rows, max = 4) {
  if (rows.length <= max) return rows
  const head = rows.slice(0, max - 1)
  const rest = rows.slice(max - 1)
  const users = sum(rest, (r) => r.users)
  const total = sum(rows, (r) => r.users)
  return [...head, { key: "other", label: "Other channels", users, share: pctOf(users, total), color: sliceColor(SLICE_COLORS.length - 1) }]
}

/** Devices by sessions (what the API measures), biggest first. `devices` = breakdowns.devices ({ key, label, value }). */
export function deviceRows(devices = []) {
  const rows = devices.filter((d) => d && d.label)
  const total = sum(rows, (d) => d.value)
  return rows
    .map((d) => ({ key: String(d.key ?? d.label).toLowerCase(), label: d.label, sessions: isNum(d.value) ? d.value : null, share: pctOf(d.value, total) }))
    .sort((a, b) => (b.sessions ?? -1) - (a.sessions ?? -1))
}

/** Landing pages by users. `pages` = the per-page endpoint's rows. */
export function landingRows(pages = []) {
  return pages
    .filter((p) => p && p.pagePath)
    .map((p) => ({
      key: p.pagePath,
      path: p.pagePath,
      users: isNum(p.activeUsers) ? p.activeUsers : null,
      views: isNum(p.pageViews) ? p.pageViews : null,
      engagementRate: isNum(p.engagementRate) ? p.engagementRate : null,
    }))
    .sort((a, b) => (b.users ?? -1) - (a.users ?? -1))
}

/** Engagement band from the reference: 60%+ green, 40–59% yellow, under 40% red. */
export function engagementTone(rate) {
  if (!isNum(rate)) return null
  if (rate >= 0.6) return "good"
  if (rate >= 0.4) return "fair"
  return "poor"
}

/** Key actions (GA4 conversions), biggest first. `conversions` = conversions.conversions ({ key, label, count, trend }). */
export function actionRows(conversions = []) {
  return conversions
    .filter((c) => c && c.label)
    .map((c) => ({ key: String(c.key ?? c.label), label: c.label, count: isNum(c.count) ? c.count : null, trend: isNum(c.trend) ? c.trend : null }))
    .sort((a, b) => (b.count ?? -1) - (a.count ?? -1))
}

/** "▲ 12% vs first half" for the Visitors box, from lib/analyticsTrends' half-against-half trend. null when there is none. */
export function visitorsDelta(kpi) {
  if (!kpi || !isNum(kpi.trend)) return null
  const size = Math.abs(kpi.trend)
  if (size < 0.05) return { text: "No change vs first half", good: null }
  return { text: `${kpi.trend >= 0 ? "▲" : "▼"} ${size.toFixed(size >= 10 ? 0 : 1)}% vs first half`, good: kpi.trend >= 0 }
}

/** The change next to a key action (percent, same convention as the old tile): "▲ 10%". */
export function trendText(trend) {
  if (!isNum(trend)) return { text: MISSING, good: null }
  if (Math.abs(trend) < 0.05) return { text: "No change", good: null }
  return { text: `${trend >= 0 ? "▲" : "▼"} ${Math.abs(trend).toFixed(Math.abs(trend) >= 10 ? 0 : 1)}%`, good: trend >= 0 }
}

/**
 * The reference's blue summary line, written only from figures we have: the biggest channel's share of visitors and the mobile share
 * of sessions. Returns "" when neither can be worked out (the banner is then hidden).
 */
export function insightSentence(channels, devices) {
  const parts = []
  const top = channels[0]
  if (top && isNum(top.share) && channels.length > 1) parts.push(`${top.label} brings ${formatShare(top.share)} of your visitors`)
  const mobile = devices.find((d) => d.key === "mobile")
  if (mobile && isNum(mobile.share)) parts.push(`${formatShare(mobile.share)} of sessions are on a phone`)
  if (!parts.length) return ""
  return `${parts.join(", and ")}.`
}

/** One CSV of the three tables on screen: a title line, a header and the rows of each, separated by a blank line. */
export function analyticsToCsv({ channels, devices, pages }, csvCell) {
  const line = (cells) => cells.map(csvCell).join(",")
  const pct = (r) => (isNum(r) ? Math.round(r * 1000) / 10 : null)
  const shareOf = (p) => (isNum(p) ? Math.round(p * 10) / 10 : null)
  const blocks = []
  if (channels.length) {
    blocks.push([
      line(["Channels"]),
      line(["Channel", "Users", "Share (%)", "Sessions", "Engagement rate (%)", "Conversions"]),
      ...channels.map((c) => line([c.label, c.users, shareOf(c.share), c.sessions, pct(c.engagementRate), c.conversions])),
    ])
  }
  if (devices.length) {
    blocks.push([
      line(["Devices"]),
      line(["Device", "Sessions", "Share (%)"]),
      ...devices.map((d) => line([d.label, d.sessions, shareOf(d.share)])),
    ])
  }
  if (pages.length) {
    blocks.push([
      line(["Landing pages"]),
      line(["Landing page", "Users", "Views", "Engagement rate (%)"]),
      ...pages.map((p) => line([p.path, p.users, p.views, pct(p.engagementRate)])),
    ])
  }
  return blocks.map((b) => b.join("\r\n")).join("\r\n\r\n")
}
