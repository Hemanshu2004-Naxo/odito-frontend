/**
 * Pure helpers for the Dashboard (design reference "Dashboard — Overview").
 * Every number shown on the Dashboard comes from an existing endpoint; these
 * functions only reshape it. Nothing here invents a value: a missing input
 * gives null, and the UI shows "—" or leaves the item out.
 */

import { scoreTone } from "@/lib/score-tone"

export const isNum = (v) => typeof v === "number" && Number.isFinite(v)

/** A hub value that is either a number or `{ score }`. */
export function scoreOf(v) {
  if (isNum(v)) return v
  if (v && isNum(v.score)) return v.score
  return null
}

/** 1234 -> "1,234"; 12345 -> "12.3K"; 1.2M. null -> "—". */
export function formatCompact(n) {
  if (!isNum(n)) return "—"
  const abs = Math.abs(n)
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1).replace(/\.0$/, "")}M`
  if (abs >= 10_000) return `${(n / 1000).toFixed(abs >= 100_000 ? 0 : 1).replace(/\.0$/, "")}K`
  return Math.round(n).toLocaleString("en-US")
}

export function formatInt(n) {
  return isNum(n) ? Math.round(n).toLocaleString("en-US") : "—"
}

/** Signed percentage label: 12.3 -> "↑ 12%", -4 -> "↓ 4%", 0 -> "No change". */
export function changeLabel(percent) {
  if (!isNum(percent)) return null
  const r = Math.round(percent)
  if (r === 0) return "No change"
  return `${r > 0 ? "↑" : "↓"} ${Math.abs(r)}%`
}

/** Sum of a key over a series. */
export function sumKey(series, key) {
  if (!Array.isArray(series) || series.length === 0) return null
  let total = 0
  let any = false
  for (const row of series) {
    if (isNum(row?.[key])) {
      total += row[key]
      any = true
    }
  }
  return any ? total : null
}

/**
 * Period-over-period proxy: the second half of the series vs the first half
 * (the same arithmetic lib/businessProfileTrends uses). null when a half is 0
 * or the series is too short.
 */
export function halfOverHalf(series, key) {
  if (!Array.isArray(series) || series.length < 4) return null
  const mid = Math.floor(series.length / 2)
  const a = sumKey(series.slice(0, mid), key)
  const b = sumKey(series.slice(mid), key)
  if (!isNum(a) || !isNum(b) || a === 0) return null
  return ((b - a) / a) * 100
}

/**
 * Daily rows -> 7-day buckets, newest bucket last, at most `weeks` buckets.
 * @returns {{ label: string, values: Record<string, number> }[]}
 */
export function weeklyBuckets(series, keys, weeks = 5) {
  if (!Array.isArray(series) || series.length === 0) return []
  const out = []
  for (let end = series.length; end > 0 && out.length < weeks; end -= 7) {
    const chunk = series.slice(Math.max(0, end - 7), end)
    const values = Object.fromEntries(keys.map((k) => [k, sumKey(chunk, k) ?? 0]))
    out.unshift({ label: shortDate(chunk[0]?.date), values })
  }
  return out
}

/** "2026-10-21" -> "Oct 21" (UTC, so a date never shifts by a day). */
export function shortDate(iso) {
  if (!iso) return ""
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso)
  if (Number.isNaN(d.getTime())) return ""
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })
}

export function longDate(iso) {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

/**
 * SVG path for a line through `values` inside a w×h box (y grows down).
 * `max` defaults to the largest value; nulls break nothing (treated as 0).
 */
export function linePath(values, w, h, { max = null, top = 10, bottom = 10 } = {}) {
  if (!Array.isArray(values) || values.length === 0) return ""
  const m = isNum(max) && max > 0 ? max : Math.max(1, ...values.map((v) => (isNum(v) ? v : 0)))
  const span = h - top - bottom
  return values
    .map((v, i) => {
      const x = values.length === 1 ? 0 : (i / (values.length - 1)) * w
      const y = h - bottom - ((isNum(v) ? v : 0) / m) * span
      return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join(" ")
}

/** The closed area under linePath(values, …) down to the baseline. */
export function areaPath(values, w, h, opts = {}) {
  const line = linePath(values, w, h, opts)
  if (!line) return ""
  const base = h - (opts.bottom ?? 10)
  return `${line} L${w} ${base} L0 ${base} Z`
}

/** stroke-dashoffset for a ring of circumference `c` filled to `score`/100. */
export function ringOffset(score, c) {
  const s = isNum(score) ? Math.max(0, Math.min(100, score)) : 0
  return (c * (1 - s / 100)).toFixed(1)
}

/** Colour of a 0–100 score (reference: >= 70 good, 50–69 fair, < 50 poor). */
export function toneVar(score) {
  const t = scoreTone(score)
  return t ? `var(--${t})` : "var(--line-strong)"
}

// ── sources ───────────────────────────────────────────────────────────────────

/**
 * The AI-crawler rows ("Can AI assistants read your site") from the AISO
 * hub's `bots`. A bot reads the site unless its status is "fail".
 */
export const AI_BOTS = [
  { key: "gptbot", name: "ChatGPT", bot: "GPTBot", color: "#10A37F" },
  { key: "claudebot", name: "Claude", bot: "ClaudeBot", color: "#C2410C" },
  { key: "perplexitybot", name: "Perplexity", bot: "PerplexityBot", color: "#0A86A0" },
  { key: "google_extended", name: "Gemini", bot: "Google-Extended", color: "#4256D6" },
  { key: "bingbot", name: "Copilot", bot: "Bingbot", color: "#7647D1" },
]

function botStatus(raw) {
  const v = raw && typeof raw === "object" ? raw.status : raw
  if (v === undefined || v === null || v === "") return null
  return String(v).toLowerCase().replace(/[-\s]/g, "")
}

/** @returns {{ rows: Array<{ key, name, bot, color, canRead: boolean|null }>, allowed: number, known: number, llms: "present"|"missing"|null }} */
export function mapAiBots(bots) {
  const rows = AI_BOTS.map((b) => {
    const s = botStatus(bots?.[b.key])
    return { ...b, canRead: s === null ? null : s !== "fail" }
  })
  const known = rows.filter((r) => r.canRead !== null).length
  const allowed = rows.filter((r) => r.canRead === true).length
  const llmsRaw = botStatus(bots?.llms_txt)
  const llms = llmsRaw === null ? null : llmsRaw === "fail" ? "missing" : "present"
  return { rows, allowed, known, llms }
}

/** Top `n` Analytics channels by sessions, with the reference's four series colours. */
const CHANNEL_COLORS = ["#16A34A", "#0A86A0", "#4256D6", "#7647D1"]
export function topChannels(channels, n = 4) {
  if (!Array.isArray(channels)) return []
  return [...channels]
    .filter((c) => isNum(c?.sessions))
    .sort((a, b) => b.sessions - a.sessions)
    .slice(0, n)
    .map((c, i) => ({ key: c.key ?? c.label, label: c.label ?? c.key, sessions: c.sessions, color: CHANNEL_COLORS[i] }))
}

/** Device rows -> share of sessions, reference colours (mobile violet, desktop teal, tablet mint). */
const DEVICE_COLORS = { mobile: "#7647D1", desktop: "#0A86A0", tablet: "#2EDB98" }
export function deviceShares(devices) {
  if (!Array.isArray(devices) || devices.length === 0) return { total: null, rows: [] }
  const total = devices.reduce((s, d) => s + (isNum(d?.value) ? d.value : 0), 0)
  if (!(total > 0)) return { total: null, rows: [] }
  const rows = [...devices]
    .filter((d) => isNum(d?.value))
    .sort((a, b) => b.value - a.value)
    .map((d) => {
      const key = String(d.key ?? d.label ?? "").toLowerCase()
      return { key, label: d.label ?? d.key, value: d.value, percent: (d.value / total) * 100, color: DEVICE_COLORS[key] ?? "#C9CDDA" }
    })
  return { total, rows }
}

/**
 * The five tracked keywords to show: ranked first (best position), then the rest. One position per keyword (2026-12-04):
 * the keyword's own current_rank; stored mobile data is ignored. `maps` is its Google Maps position, when there is one.
 */
export function trackedKeywordRows(keywords, limit = 5) {
  if (!Array.isArray(keywords)) return []
  const rank = (k) => ("current_rank" in (k ?? {}) ? k.current_rank : (k?.best_rank ?? k?.rank ?? null))
  const rows = keywords.map((k) => {
    const p = rank(k)
    const prev = k?.last_scan_rank ?? k?.prev_scan_rank ?? null
    return {
      id: k?._id ?? k?.id ?? k?.keyword,
      keyword: k?.keyword ?? "",
      position: isNum(p) ? p : null,
      change: isNum(p) && isNum(prev) ? prev - p : null,
      // Google Maps position from the same check (local projects); null = not in the Maps results or not checked.
      maps: isNum(k?.maps_rank) ? k.maps_rank : null,
    }
  })
  return rows
    .sort((a, b) => (a.position ?? 1e9) - (b.position ?? 1e9) || a.keyword.localeCompare(b.keyword))
    .slice(0, limit)
}

/** "↑3" / "↓4" / "—" for a rank change (positive = moved up). */
export function rankChangeLabel(change) {
  if (!isNum(change) || change === 0) return { text: "—", good: null }
  return { text: `${change > 0 ? "↑" : "↓"}${Math.abs(change)}`, good: change > 0 }
}

/**
 * "Start here": the three most important things the Dashboard already knows
 * about, ranked critical > warning. Each links to the page that fixes it.
 *
 * @param {{ fixFirst?: any[], mobileSpeed?: number|null, bots?: ReturnType<typeof mapAiBots>|null, geo?: number|null }} input
 */
export function startHereItems({ fixFirst = [], mobileSpeed = null, bots = null, geo = null } = {}) {
  const items = []
  if (isNum(mobileSpeed) && mobileSpeed < 50) {
    items.push({ id: "mobile-speed", severity: "critical", title: "Speed up mobile pages", why: `Mobile performance score ${Math.round(mobileSpeed)} of 100`, href: "/app/pagespeed", cta: "Open Performance" })
  }
  if (bots && bots.known > 0 && bots.allowed < bots.known) {
    const blocked = bots.known - bots.allowed
    items.push({ id: "ai-bots", severity: "critical", title: `Let ${blocked} AI assistant${blocked === 1 ? "" : "s"} read your site`, why: "Blocked crawlers can't quote or recommend you", href: "/app/aiso", cta: "Open AISO" })
  }
  if (bots?.llms === "missing") {
    items.push({ id: "llms", severity: "warning", title: "Add an llms.txt file", why: "A short note for AI listing your key pages and services", href: "/app/aiso", cta: "Open AISO" })
  }
  if (isNum(geo) && geo < 50) {
    items.push({ id: "geo", severity: "warning", title: "Help AI confirm you as a real business", why: `GEO score ${Math.round(geo)} of 100`, href: "/app/geo-hub", cta: "Open GEO" })
  }
  for (const i of fixFirst ?? []) {
    items.push({ id: `ff-${i.id}`, severity: i.severity === "critical" ? "critical" : "warning", title: i.title, why: i.why, href: i.cta?.href ?? "/app/domain-overview", cta: i.cta?.label ?? "Open" })
  }
  const rank = { critical: 0, warning: 1 }
  return items.sort((a, b) => rank[a.severity] - rank[b.severity]).slice(0, 3)
}

/** Greeting by the viewer's local time. */
export function greeting(date = new Date()) {
  const h = date.getHours()
  if (h < 12) return "Good morning"
  if (h < 18) return "Good afternoon"
  return "Good evening"
}
