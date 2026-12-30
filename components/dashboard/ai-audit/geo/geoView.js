/**
 * PURE view rules for the GEO page (design reference "AI search — GEO"). Everything is built from the stored AI audit
 * (GET /geo-hub/:id and its issues); a figure the audit does not have stays null and shows as "—", never invented.
 */

const isNum = (v) => typeof v === "number" && Number.isFinite(v)

/** The six entity signals the backend validates (aiHubController GEO_SIGNAL_META), with plain-language copy. */
export const SIGNALS = Object.freeze({
  lb_schema: {
    rule: "GEO-059",
    name: "Business schema (LocalBusiness)",
    why: "Schema tells AI, in a format it reads directly, that you are a real local business with a name, address, hours and services.",
  },
  same_as: {
    rule: "GEO-G2",
    name: "Links to your profiles (sameAs)",
    why: "sameAs links connect your website to your Google, Facebook and directory profiles, so AI knows they are all the same business.",
  },
  nap: {
    rule: "GEO-G1",
    name: "Name, address and phone",
    why: "AI cross-checks your name, address and phone number. They should be complete and identical in your schema and on the page.",
  },
  geocoords: {
    rule: "GEO-060",
    name: "Map coordinates",
    why: "Coordinates pin your business to an exact place, which helps AI answer “near me” and area questions with you.",
  },
  hours: {
    rule: "GEO-061",
    name: "Opening hours",
    why: "AI assistants are often asked “is it open now?”. Without hours in your schema they cannot answer for you.",
  },
  // (GEO-G3 "Review rating (AggregateRating)" is retired: the backend no longer sends that signal.)
})

/** Backend status -> reference result word. */
export const RESULT = Object.freeze({
  pass: "Present",
  warning: "Partly",
  fail: "Missing",
  not_applicable: "Not checked",
})
const RESULT_ORDER = { fail: 0, warning: 1, pass: 2, not_applicable: 3 }
const STATUS_TONE_FALLBACK = "fail"

/**
 * Signal rows, missing first. Each row carries the matching audit issue (for the fix text and the pages) when one exists.
 * @param {Array<{id:string,label:string,status:string,description:string,passed_pages:number,applicable_pages:number}>} validation
 * @param {Array<{rule_id:string}>} issues
 */
export function buildSignalRows(validation, issues) {
  const byRule = new Map((issues ?? []).map((i) => [i.rule_id, i]))
  return (validation ?? [])
    .map((v, idx) => {
      const meta = SIGNALS[v.id] ?? null
      const status = RESULT[v.status] ? v.status : STATUS_TONE_FALLBACK
      const issue = meta ? byRule.get(meta.rule) ?? null : null
      return {
        id: v.id,
        idx,
        rule: meta?.rule ?? null,
        name: meta?.name ?? v.label ?? v.id,
        status,
        result: RESULT[status],
        found: v.description ?? "",
        passed: isNum(v.passed_pages) ? v.passed_pages : null,
        applicable: isNum(v.applicable_pages) ? v.applicable_pages : null,
        why: meta?.why ?? null,
        fix: issue?.recommendation ?? null,
        urls: issue?.affected_urls ?? [],
      }
    })
    .sort((a, b) => RESULT_ORDER[a.status] - RESULT_ORDER[b.status] || a.idx - b.idx)
}

/** How many of the CHECKED signals are fully present (a signal no audited page applies to is not counted). Null when none was checked. */
export function countPresent(validation) {
  if (!Array.isArray(validation) || !validation.length) return null
  const checked = validation.filter((v) => v.status !== "not_applicable")
  if (!checked.length) return null
  return { present: checked.filter((v) => v.status === "pass").length, total: checked.length }
}

/** Schema coverage per page type, worst first, with a result word (≥ 80 % Present, ≥ 50 % Partly, else Missing). */
export function buildSchemaRows(coverage) {
  return (coverage ?? [])
    .filter((c) => isNum(c.applicable_pages) && c.applicable_pages > 0)
    .map((c) => {
      const pct = isNum(c.coverage_percent) ? Math.round(c.coverage_percent) : 0
      const status = pct >= 80 ? "pass" : pct >= 50 ? "warning" : "fail"
      return { type: c.schema_type, applicable: c.applicable_pages, withSchema: c.pages_with_schema ?? 0, missing: c.pages_missing_schema ?? 0, pct, status, result: RESULT[status], urls: c.affected_urls ?? [] }
    })
    .sort((a, b) => a.pct - b.pct || String(a.type).localeCompare(String(b.type)))
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

/**
 * The one-line summary under the boxes, from the stored figures only.
 * @returns {{ tone: "bad"|"warn"|"good", text: string } | null}
 */
export function buildGeoSummary({ score, rows }) {
  if (!isNum(score) || !rows?.length) return null
  if (rows.every((r) => r.status === "not_applicable")) {
    return { tone: "info", text: "No audited page is a home, contact, location or about page, so the business signals were not checked." }
  }
  const missing = rows.filter((r) => r.status === "fail")
  const partly = rows.filter((r) => r.status === "warning")
  const tone = score >= 70 ? "good" : score >= 40 ? "warn" : "bad"
  const names = (list) => list.map((r) => r.name.replace(/\s*\(.*\)$/, "").toLowerCase()).join(", ")
  if (!missing.length && !partly.length) return { tone: "good", text: "AI tools can confirm who you are: every entity signal we check is present on your key pages." }
  const parts = []
  if (missing.length) parts.push(`${plural(missing.length, "signal is", "signals are")} missing (${names(missing)})`)
  if (partly.length) parts.push(`${plural(partly.length, "is", "are")} only partly in place (${names(partly)})`)
  const lead = tone === "good" ? "AI tools can mostly confirm your business is real, but" : "AI tools can't fully confirm your business is real:"
  return { tone, text: `${lead} ${parts.join(" and ")}. These are what ChatGPT, Gemini and Google AI check before recommending a business.` }
}
