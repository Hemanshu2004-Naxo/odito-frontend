import { ASK_MAX, MANUAL_CHANGE, agentAskHref } from "@/lib/agent/agentView"

/** Words and small rules of "Why pages aren't indexed" (components/dashboard/google-visibility/search-console/PageIndexingSection). */

export const TOTALS_NOTE = "Based on URLs Odito has checked. Totals may differ from Google Search Console."

/** How often to ask for progress: quickly while the job works, slowly while it waits, not at all when there is nothing to do. */
export function progressPollMs(p) {
  if (!p) return false
  if (p.status === "waiting_quota" || p.status === "retry_later") return 60_000
  if (p.status === "reconnect_google" || p.status === "blocked") return false
  return p.open || p.recheckPending ? 4_000 : false
}

const n = (v) => Number(v || 0).toLocaleString("en-US")
const at = (iso) => (iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "")

/** @returns {{ text: string, tone: 'info'|'warn', action?: 'reconnect'|'retry' }|null} the line under the title */
export function progressMessage(p) {
  if (!p) return null
  if (p.needsReconnect || p.status === "reconnect_google") return { tone: "warn", action: "reconnect", text: "Google access has expired or was removed. Reconnect Google, then start the scan again to continue where it stopped." }
  if (p.status === "blocked") return { tone: "warn", action: "retry", text: p.message || "Google refused this property." }
  if (p.status === "waiting_quota") return { tone: "info", text: `${p.message || "Today's checks are used."} The scan continues by itself ${at(p.resumeAt)}.` }
  if (p.status === "retry_later") return { tone: "warn", action: "retry", text: p.message || "Google is not answering. The scan tries again by itself." }
  if (!p.open) return null
  if (p.status === "collecting") return { tone: "info", text: "Collecting your site's URLs…" }
  return { tone: "info", text: `Checking pages with Google: ${n(p.done)} of ${n(p.total)}.` }
}

const SOURCE = { sitemap: "Sitemaps", crawler: "Odito crawler", search_analytics: "Search results", wordpress: "WordPress", gsc_export: "Uploaded export" }
export const sourceLabel = (s) => SOURCE[s] ?? s

const clip = (v, max) => { const t = String(v ?? "").replace(/\s+/g, " ").trim(); return t.length > max ? `${t.slice(0, max - 1)}…` : t }

/** Often on purpose (login pages, filters, old addresses), so the agent has to ask what the owner wants before suggesting a change. */
const ASK = `Explain in plain words why Google does not index this page. Some pages are left out on purpose: tell me when that may be the case here. Then suggest the exact fix, step by step. Do not remove a noindex tag, edit robots.txt or create a redirect: show me the change and wait for my approval. ${MANUAL_CHANGE}`

/** "Fix with AI": the page, the reason and what Google said about it. */
export function indexingAskText(row) {
  const facts = [
    ["Google's status", row.coverageState],
    ["Page fetch", row.pageFetchState],
    ["Robots.txt", row.robotsTxtState],
    ["Indexing", row.indexingState],
    ["Google's canonical", row.googleCanonical !== row.url && row.googleCanonical],
    ["My canonical", row.userCanonical !== row.url && row.userCanonical],
    ["Last crawl", row.lastCrawlTime?.slice(0, 10)],
    ["Linked from", row.referringUrls?.[0]],
  ].filter(([, v]) => v).map(([k, v]) => `${k}: ${clip(v, 120)}`)
  const body = [`Help me fix a page that Google does not index: "${clip(row.label, 100)}".`, `Page: ${clip(row.url, 260)}`, ...facts].join("\n")
  const room = ASK_MAX - ASK.length - 1
  return `${body.length > room ? `${body.slice(0, room - 1)}…` : body}\n${ASK}`
}
export const indexingAskHref = (row) => agentAskHref(indexingAskText(row))
