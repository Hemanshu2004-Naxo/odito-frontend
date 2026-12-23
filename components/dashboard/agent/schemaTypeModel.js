// Pure helpers of the "Schema type doesn't match page" card (no React). Every value comes from the server's check
// (GET /agent/schema-type-checks/:id); nothing here decides what a page is or what may be applied.

export const SETTINGS_HREF = "/app/settings/profile" // Connected accounts -> WordPress: pair, update, allow
const CONFIDENCE = { high: "High", medium: "Medium", low: "Low" }
export const confidenceLabel = (c) => CONFIDENCE[c] || "–"
export const typesText = (types) => (types?.length ? types.join(" + ") : "None")
const pages = (n) => `${n} ${n === 1 ? "page" : "pages"}`

/** The card's one state, first match wins. */
export function cardPhase(view) {
  if (!view) return "loading"
  if (view.job.running) return view.job.kind // check | preview | apply
  if (view.pages.some((p) => ["ready", "changed"].includes(p.outcome))) return "review"
  if (view.pages.some((p) => ["fixed", "undone", "failed"].includes(p.outcome))) return "report"
  return "table"
}

export function progressText(view) {
  const { kind, done, total } = view.job
  const now = Math.min(done + 1, total)
  if (kind === "check") return `Checking ${now} of ${pages(total)}`
  if (kind === "preview") return `Preparing ${now} of ${pages(total)}`
  return `Applying ${now} of ${pages(total)}`
}

export const fixablePages = (view) => view.pages.filter((p) => p.state === "checked" && p.check?.verdict === "fix" && !["fixed", "ready", "changed"].includes(p.outcome))
export const readyPages = (view) => view.pages.filter((p) => ["ready", "changed"].includes(p.outcome) && p.plan)
/** What the server needs to record the approval of the exact version on screen. */
export const approvalsFor = (list) => list.map((p) => ({ url: p.url, planId: p.plan.id, fingerprint: p.plan.fingerprint }))

const VERDICT = {
  fix: { label: "Can be fixed", tone: "info" },
  correct: { label: "Already correct", tone: "ok" },
  manual: { label: "Manual for now", tone: "warn" },
  needs_review: { label: "Needs review", tone: "warn" },
}
export function rowStatus(p) {
  if (p.state === "pending") return { label: "Waiting", tone: "muted" }
  if (p.state === "checking") return { label: "Checking…", tone: "muted" }
  if (p.state === "failed") return { label: "Could not read", tone: "bad" }
  if (p.outcome === "fixed") return { label: "Fixed", tone: "ok" }
  if (p.outcome === "undone") return { label: "Undone", tone: "muted" }
  if (p.outcome === "failed") return { label: "Not applied", tone: "bad" }
  return VERDICT[p.check?.verdict] || { label: "–", tone: "muted" }
}

/** Fixed / Skipped / Failed, every page exactly once, each with its reason. */
export function reportOf(view) {
  const out = { fixed: [], undone: [], failed: [], skipped: [] }
  for (const p of view.pages) {
    if (p.blocked) continue // said once, above the list
    if (p.outcome === "fixed") out.fixed.push({ page: p, reason: `Now ${typesText(p.chosenType ? [p.chosenType] : p.check?.recommended)}. Checked on your live page.${p.recheck === "skipped" ? " The issue count updates with the next audit." : ""}` })
    else if (p.outcome === "undone") out.undone.push({ page: p, reason: "The original schema is back." })
    else if (p.outcome === "failed") out.failed.push({ page: p, reason: p.fixError?.message || p.message || "The change could not be applied." })
    else if (p.state === "failed") out.failed.push({ page: p, reason: p.error?.message || "Odito could not read this page." })
    else out.skipped.push({ page: p, reason: p.check?.note || (p.outcome === "skipped" ? p.message : null) || "You did not choose this page." })
  }
  return out
}
