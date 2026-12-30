// Pure data helpers for the On-Page issues screen (no React, no fetching).
// Input is the /onpage-issues payload: issues[] = { issue_code, title, issue_message, severity, category,
// pages_affected, page_urls[] } and summary = { total_issue_types, total_issues_found, total_pages_analyzed }.

export const SEVERITIES = ["high", "medium", "low"]
const SEV_RANK = { high: 3, medium: 2, low: 1 }

/** Anything that is not high/medium counts as low (info, pass, unknown) so it still shows up somewhere. */
export function normalizeSeverity(sev) {
  const s = String(sev || "").toLowerCase()
  if (s === "high" || s === "critical") return "high"
  if (s === "medium" || s === "warning") return "medium"
  return "low"
}

/**
 * "Auto-fix" = Odito can write the fix for you (WordPress-fixable field types plus the alt-text and organization fixes).
 * "You" = Odito explains how, the change is yours to make. `autoFixIds` is passed in so this stays in step with the
 * fix panels instead of keeping a second list here.
 *
 * `overrides` (per issue code) come from the server for the author & schema issues, where the answer depends on the
 * site: { who: 'auto'|'you'|'update'|'allow'|'connect'|'offline', autoPages, totalPages, reason, pages: [{ url, supported, reason }] }.
 * Such an issue with no override yet (still loading, or the check failed) shows "You": never an Auto-fix Odito may not do.
 */
/** The plugin states that stop an automatic fix: each has its own words, never a plain "You". */
export const PLUGIN_STATES = Object.freeze({ connect: "Connect plugin", update: "Update plugin", allow: "Allow fixes", offline: "Plugin not answering" })

export function whoFixes(issueCode, autoFixIds, overrides = null, agentFixIds = null) {
  const o = overrides?.[issueCode]
  if (o && (o.who === "auto" || o.who === "you" || PLUGIN_STATES[o.who])) return o.who
  if (agentFixIds?.has(issueCode)) return "you"
  return autoFixIds?.has(issueCode) ? "auto" : "you"
}

/** The Who-fixes pill text: "Auto-fix (n of m pages)" when only some pages can be fixed automatically. */
export function whoLabel(who, override = null) {
  if (PLUGIN_STATES[who]) return PLUGIN_STATES[who]
  if (who === "auto" && override?.paste) return "Ready to paste" // the chat gives the schema; the plugin cannot write it here
  if (who === "auto" && override && override.totalPages > 0 && override.autoPages < override.totalPages) {
    return `Auto-fix (${override.autoPages} of ${override.totalPages} pages)`
  }
  return who === "auto" ? "Auto-fix" : "You"
}

export function buildIssueRows(issues = [], autoFixIds = new Set(), { overrides = null, agentFixIds = null } = {}) {
  return issues
    .map((iss) => {
      const override = overrides?.[iss.issue_code] || null
      const who = whoFixes(iss.issue_code, autoFixIds, overrides, agentFixIds)
      const agentFix = !!agentFixIds?.has(iss.issue_code)
      return {
        key: `${iss.issue_code}::${iss.data_path ?? ""}`,
        code: iss.issue_code,
        title: iss.title || iss.issue_message || "Issue",
        detail: iss.issue_message && iss.issue_message !== iss.title ? iss.issue_message : "",
        severity: normalizeSeverity(iss.severity),
        category: iss.category || "Other",
        pages: iss.pages_affected || 0,
        urls: Array.isArray(iss.page_urls) ? iss.page_urls : [],
        who,
        whoLabel: whoLabel(who, override),
        whoReason: override?.reason || null,
        // Author & schema issues: "Fix with AI" opens the AI Agent with these pages; "See how" opens the issue.
        agentFix,
        pageVerdicts: agentFix && Array.isArray(override?.pages) ? Object.fromEntries(override.pages.map((p) => [p.url, p])) : null,
        raw: iss,
      }
    })
    .sort((a, b) => b.pages - a.pages)
}

/** Can Odito fix this issue on this page automatically? (Only author & schema rows carry per-page answers.) */
export function pageIsAutoFixable(row, url) {
  if (row.who !== "auto") return false
  if (!row.agentFix) return true
  const v = row.pageVerdicts?.[url]
  return v ? v.supported !== false : false
}

export function severityStats(rows, totalPages = 0) {
  const out = { all: { issues: 0, types: rows.length }, high: { issues: 0, types: 0 }, medium: { issues: 0, types: 0 }, low: { issues: 0, types: 0 } }
  for (const r of rows) {
    out.all.issues += r.pages
    out[r.severity].issues += r.pages
    out[r.severity].types += 1
  }
  out.totalPages = totalPages
  return out
}

/** "Fixing the top 5 issues clears X of Y problems (Z%)", and how many of those five Odito can fix itself. */
export function quickWin(rows, n = 5) {
  const total = rows.reduce((s, r) => s + r.pages, 0)
  const top = rows.slice(0, n)
  const cleared = top.reduce((s, r) => s + r.pages, 0)
  return {
    count: top.length,
    cleared,
    total,
    percent: total > 0 ? Math.round((cleared / total) * 100) : 0,
    autoCount: top.filter((r) => r.who === "auto").length,
  }
}

export function categoriesOf(rows) {
  return [...new Set(rows.map((r) => r.category))].sort()
}

export function filterIssueRows(rows, { severity = "all", category = "all", who = "all", query = "" } = {}) {
  const q = query.trim().toLowerCase()
  return rows.filter((r) => {
    if (severity !== "all" && r.severity !== severity) return false
    if (category !== "all" && r.category !== category) return false
    // "You" includes the plugin states: until the owner has done that step, Odito cannot fix it.
    if (who !== "all" && r.who !== who && !(who === "you" && PLUGIN_STATES[r.who])) return false
    if (q && !`${r.title} ${r.detail} ${r.category}`.toLowerCase().includes(q)) return false
    return true
  })
}

export function pathOf(url) {
  if (!url) return "/"
  try {
    const u = new URL(url, "http://x")
    return `${u.pathname}${u.search}` || "/"
  } catch {
    return String(url)
  }
}

export function pageNameFromUrl(url) {
  const path = pathOf(url).split("?")[0]
  const last = path.split("/").filter(Boolean).pop()
  if (!last) return "Home"
  return last.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")
}

/** Turns issue->pages into page->issues. Sorted by high-priority count, then medium, then total. */
export function buildPageRows(rows) {
  const map = new Map()
  for (const r of rows) {
    for (const url of r.urls) {
      if (!map.has(url)) map.set(url, { url, high: 0, medium: 0, low: 0, total: 0, issues: [] })
      const p = map.get(url)
      p[r.severity] += 1
      p.total += 1
      p.issues.push(r)
    }
  }
  const pages = [...map.values()]
  for (const p of pages) p.issues.sort((a, b) => SEV_RANK[b.severity] - SEV_RANK[a.severity] || b.pages - a.pages)
  return pages.sort((a, b) => b.high - a.high || b.medium - a.medium || b.total - a.total || a.url.localeCompare(b.url))
}

export function filterPageRows(pages, query = "") {
  const q = query.trim().toLowerCase()
  if (!q) return pages
  return pages.filter((p) => `${p.url} ${pageNameFromUrl(p.url)}`.toLowerCase().includes(q))
}

export function percentOf(pages, totalPages) {
  if (!totalPages) return 0
  return Math.min(100, Math.round((pages / totalPages) * 100))
}

/** Same wording as the Weekly Tasks handoff (odito_backend weekly_tasks/service/agentHandoff.js STEP_BY_STEP). */
export const AGENT_STEP_BY_STEP = "Start with the first one only. Then tell me how many are left and ask me before doing the next one."
const AGENT_REQUEST_MAX = 1000 // the agent's custom request limit (characters)

/**
 * "Fix with AI" on any On-Page issue: the request that opens an AI Agent chat about it. Names the issue, lists the
 * pages (paths, "• and N more" when they do not fit), asks to see each change before it goes live and to go one
 * page at a time. Always within the agent's 1,000-character limit.
 * @param {{ title: string, detail?: string, urls?: string[], totalPages?: number }} issue
 */
export const AGENT_SITE_WIDE = "This is one site-wide fix: check all of these pages together, then propose it once for every page."
export function agentRequestForIssue({ title, detail = "", urls = [], totalPages = 0, scope = "page" }) {
  const paths = [...new Set((urls || []).map((u) => pathOf(u) || u))]
  const total = Math.max(totalPages || 0, paths.length)
  const name = `"${String(title || "Issue").trim()}"${detail ? ` (${String(detail).trim().replace(/\.$/, "")})` : ""}`
  const head = `Please help me fix this On-Page issue on my site: ${name}.`
  // A site-wide fix (scope "site", e.g. BreadcrumbList) is one change for every page: never one page at a time.
  const tail = scope === "site"
    ? `${AGENT_SITE_WIDE} Show me what will change before anything changes.`
    : `Look at each page first, then suggest the fix so I can approve it before anything changes. ${total > 1 ? AGENT_STEP_BY_STEP : ""}`.trim()
  const build = (n) => {
    if (!paths.length) return `${head}\n\n${tail}`
    const lines = paths.slice(0, n).map((p) => `• ${p === "/" ? "/ (home page)" : p}`)
    if (total > n) lines.push(`• and ${total - n} more`)
    return `${head}\n\n${total === 1 ? "Page" : "Pages"}:\n${lines.join("\n")}\n\n${tail}`
  }
  for (let n = Math.min(paths.length, 10); n >= 1; n--) {
    const text = build(n)
    if (text.length <= AGENT_REQUEST_MAX) return text
  }
  return build(1).slice(0, AGENT_REQUEST_MAX)
}
