/**
 * PURE view rules for the AISO page (design reference "AI search — AISO"). Built from the stored AI audit (GET /aiso-hub/:id and its
 * issues) only; a figure the audit does not have stays null.
 */

const isNum = (v) => typeof v === "number" && Number.isFinite(v)

/** The five crawlers the audit reads from robots.txt (aiHubController deriveBotStatuses). */
export const BOTS = Object.freeze([
  { key: "gptbot", tool: "ChatGPT", bot: "GPTBot", use: "Training + answers", color: "#10A37F", logo: "/ai png/chatgpt.png" },
  { key: "claudebot", tool: "Claude", bot: "ClaudeBot", use: "Training + answers", color: "#C2410C", logo: "/ai png/claude.png" },
  { key: "perplexitybot", tool: "Perplexity", bot: "PerplexityBot", use: "Live answers", color: "#0A86A0", logo: "/ai png/perplexity-ai.png" },
  { key: "google_extended", tool: "Gemini", bot: "Google-Extended", use: "Training", color: "#4256D6", logo: "/ai png/gemini.png" },
  { key: "bingbot", tool: "Bing & Copilot", bot: "Bingbot", use: "Search + answers", color: "#7647D1", logo: "/ai png/bing.png" },
])

/** Bot rows with their robots.txt result; a bot the audit did not report is "unknown", never "allowed". */
export function buildBotRows(bots) {
  return BOTS.map((b) => {
    const s = bots?.[b.key]
    return { ...b, status: s === "pass" ? "allowed" : s === "fail" ? "blocked" : "unknown" }
  })
}

export function countAllowed(rows) {
  const known = rows.filter((r) => r.status !== "unknown")
  return known.length ? { allowed: known.filter((r) => r.status === "allowed").length, total: rows.length } : null
}

/** llms.txt: optimized | warning (exists, not accurate) | fail (missing). */
export const LLMS = Object.freeze({
  optimized: { label: "Found and accurate", tone: "good" },
  warning: { label: "Found, but out of date", tone: "warn" },
  fail: { label: "Not found", tone: "bad" },
})

/** The four AISO areas in the audit's order, with the reference's questions. */
export const PILLARS = Object.freeze([
  { key: "crawlability", label: "Crawlability", question: "Can AI bots reach your pages?" },
  { key: "citability", label: "Citability", question: "Is your content easy to quote?" },
  { key: "authority", label: "Authority", question: "Can AI trust who wrote it?" },
  { key: "coverage", label: "Coverage", question: "Do your key pages give AI enough to work with?" },
])

const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 }

/**
 * Each area with its score, check counts and the audit's issues in it (worst first).
 * Issues whose card is not one of the four land in the area list as "other" (kept, never dropped).
 */
export function buildPillars(hub, issues) {
  const byCard = new Map()
  for (const i of issues ?? []) {
    const k = PILLARS.some((p) => p.key === i.card) ? i.card : "other"
    if (!byCard.has(k)) byCard.set(k, [])
    byCard.get(k).push(i)
  }
  const sortIssues = (list) => [...list].sort((a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9) || (b.pages_affected ?? Infinity) - (a.pages_affected ?? Infinity))
  const out = PILLARS.map((p) => {
    const card = hub?.cards?.[p.key] ?? {}
    const score = isNum(hub?.hero?.[p.key]) ? hub.hero[p.key] : isNum(card.score) ? card.score : null
    return { ...p, score, passed: isNum(card.total_passed) ? card.total_passed : null, failed: isNum(card.total_failed) ? card.total_failed : null, issues: sortIssues(byCard.get(p.key) ?? []) }
  })
  if (byCard.has("other")) out.push({ key: "other", label: "Other checks", question: "Checks outside the four areas", score: null, passed: null, failed: null, issues: sortIssues(byCard.get("other")) })
  return out
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

/**
 * The one-line summary under the boxes, from stored figures only.
 * @returns {{ tone: "bad"|"warn"|"good", text: string } | null}
 */
export function buildAisoSummary({ score, botRows, pillars, llms }) {
  if (!isNum(score)) return null
  const tone = score >= 70 ? "good" : score >= 40 ? "warn" : "bad"
  const allowed = countAllowed(botRows)
  const blocked = botRows.filter((r) => r.status === "blocked").map((r) => r.tool)
  const scored = pillars.filter((p) => isNum(p.score))
  const weakest = scored.length ? scored.reduce((a, b) => (b.score < a.score ? b : a)) : null
  const parts = []
  if (allowed) parts.push(blocked.length ? `${blocked.join(", ")} ${blocked.length === 1 ? "is" : "are"} blocked in your robots.txt` : `all ${allowed.total} major AI crawlers are allowed`)
  if (llms === "fail") parts.push("you have no llms.txt")
  if (weakest && weakest.score < 70) parts.push(`your weakest area is ${weakest.label.toLowerCase()} (${weakest.score} / 100)`)
  const lead = tone === "good" ? "AI systems can read and quote most of your site" : tone === "warn" ? "AI systems can read parts of your site" : "AI systems struggle to read and quote your site"
  if (!parts.length) return { tone, text: `${lead}.` }
  const open = pillars.reduce((n, p) => n + p.issues.length, 0)
  return { tone, text: `${lead}: ${parts.join(", ")}.${open ? ` ${plural(open, "issue", "issues")} to fix below.` : ""}` }
}
