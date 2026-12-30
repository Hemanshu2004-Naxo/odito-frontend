/**
 * PURE view rules for the AEO page (design reference "AI search — AEO"). Everything is built from the stored audit (GET /aeo-hub/:id and its
 * issues); a figure the audit does not have is null and is shown as "—", never invented.
 */

const isNum = (v) => typeof v === "number" && Number.isFinite(v)

export const CHECKS = Object.freeze([
  { key: "answer_first", label: "Answer first" },
  { key: "faq_section", label: "FAQ section" },
  { key: "faq_schema", label: "FAQ schema" },
  { key: "voice", label: "Voice markup" },
])

const POINTS = { yes: 1, partly: 0.5, no: 0 }

/** 0–100: how many of the four checks a page passes (partly = half). */
export function pageReadiness(row) {
  const known = CHECKS.map((c) => POINTS[row?.[c.key]]).filter(isNum)
  return known.length ? Math.round((known.reduce((a, b) => a + b, 0) / CHECKS.length) * 100) : null
}

/** Pages sorted most ready first, each with its readiness. */
export function rankPages(rows) {
  return (rows ?? []).map((r) => ({ ...r, readiness: pageReadiness(r) })).sort((a, b) => (b.readiness ?? -1) - (a.readiness ?? -1) || String(a.url).localeCompare(String(b.url)))
}

/** Ready (≥ 75), partly ready (25–74) and not ready (< 25) page counts. */
export function countReadiness(rows) {
  const out = { ready: 0, partly: 0, not: 0 }
  for (const r of rows ?? []) {
    const s = pageReadiness(r)
    if (!isNum(s)) continue
    if (s >= 75) out.ready += 1
    else if (s >= 25) out.partly += 1
    else out.not += 1
  }
  return out
}

/** "FAQ & voice markup": the mean of the two markup scores; null when neither is known. */
export function markupScore(cards) {
  const v = [cards?.faq_coverage?.score, cards?.voice_search?.score].filter(isNum)
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null
}

/** Score words of the reference: Good ≥ 70, Needs work 40–69, Poor / Missing below. */
export function scoreWord(score, { zero = "Poor" } = {}) {
  if (!isNum(score)) return null
  if (score >= 70) return "Good"
  if (score >= 40) return "Needs work"
  return score === 0 ? zero : "Poor"
}

const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 }
/** Issues worst first: severity, then how many pages they affect. */
export function sortIssues(issues) {
  return [...(issues ?? [])].sort((a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9) || (b.pages_affected ?? 0) - (a.pages_affected ?? 0))
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

/** The one-sentence summary under the boxes, from the stored figures only. Null when there is nothing to say. */
export function buildAeoSummary({ pagesTotal, counts, rows }) {
  if (!isNum(pagesTotal) || pagesTotal === 0 || !rows?.length) return null
  const n = rows.length
  const answerFirst = rows.filter((r) => r.answer_first === "yes").length
  const withSchema = rows.filter((r) => r.faq_schema !== "no").length
  const voice = rows.filter((r) => r.voice === "yes").length
  const parts = [`Answer engines (Google AI, voice assistants, ChatGPT) pick pages that answer the question in the first lines.`]
  parts.push(answerFirst === 0 ? `None of your ${plural(n, "page", "pages")} does that yet` : `${answerFirst} of your ${plural(n, "page", "pages")} ${answerFirst === 1 ? "does" : "do"} that`)
  const markup = withSchema === 0 && voice === 0 ? "and no page has FAQ or voice markup" : `${withSchema} ${withSchema === 1 ? "has" : "have"} FAQ markup and ${voice} voice markup`
  return `${parts[0]} ${parts[1]}, ${markup}. ${counts.ready ? `${plural(counts.ready, "page is", "pages are")} answer-ready.` : "No page is fully answer-ready yet."}`
}
