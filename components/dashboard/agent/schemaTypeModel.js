// Pure helpers of the "Schema type doesn't match page" card (no React). Every value comes from the server's check
// (GET /agent/schema-type-checks/:id); nothing here decides what a page is or what may be applied.

export const SETTINGS_HREF = "/app/settings/profile" // Connected accounts -> WordPress: pair, update, allow
const CONFIDENCE = { high: "High", medium: "Medium", low: "Low" }
export const confidenceLabel = (c) => CONFIDENCE[c] || "–"
export const typesText = (types) => (types?.length ? types.join(" + ") : "None")
const pages = (n) => `${n} ${n === 1 ? "page" : "pages"}`

/** Outcomes with a before/after on screen; a draft was made while the plugin cannot apply it yet. */
const GENERATED = ["ready", "changed", "draft"]
const DONE = ["fixed", ...GENERATED]
/** The card's one state, first match wins. */
export function cardPhase(view) {
  if (!view) return "loading"
  if (view.job.running) return view.job.kind // check | preview | apply
  if (view.pages.some((p) => GENERATED.includes(p.outcome))) return "review"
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

export const fixablePages = (view) => view.pages.filter((p) => p.state === "checked" && p.check?.verdict === "fix" && !DONE.includes(p.outcome))
/** Pages Odito is not sure about: prepared one by one after the owner's OK, never with "all". */
export const isReview = (p) => p.check?.verdict === "needs_review"
export const reviewPages = (view) => view.pages.filter((p) => p.state === "checked" && isReview(p) && !DONE.includes(p.outcome))
export const isCorrect = (p) => p.check?.verdict === "correct" && !p.outcome
/** Pages the plugin cannot write: ready code with steps instead of a preview. */
export const isCopyOnly = (p) => p.check?.verdict === "manual" && Boolean(p.paste) && !p.outcome
/** Service pages whose service is unclear: the owner names it, Odito never guesses. */
export const questionPages = (view) => view.pages.filter((p) => p.question && !DONE.includes(p.outcome))
/** Pages with a before/after to review. */
export const generatedPages = (view) => view.pages.filter((p) => GENERATED.includes(p.outcome) && p.preview)
/** Can this generated page be applied now? A draft never can. */
export const canApply = (view, p) => view.site.ready && ["ready", "changed"].includes(p.outcome) && Boolean(p.plan)
/** What takes the place of "Apply to website": { label, action } or null when it can be applied. action "retry" = ask the plugin again. */
export function nextStep(view, p) {
  if (canApply(view, p)) return null
  if (!view.site.ready) return { label: view.site.action === "retry" ? "Check again" : view.site.title, action: view.site.action }
  return p.needsUpdate ? { label: "Update plugin", action: "update" } : { label: "Generate again", action: "generate" }
}
/** The text fields of the edit form <-> the service the server returns. */
export const serviceForm = (s) => ({ name: s.name, description: s.description, serviceType: s.serviceType, areaServed: s.areaServed.join(", ") })
export const serviceEdit = (f) => ({ ...f, areaServed: f.areaServed.split(",").map((a) => a.trim()).filter(Boolean) })
/** What the server needs to record the approval of the exact version on screen. */
export const approvalsFor = (list) => list.map((p) => ({ url: p.url, planId: p.plan.id, fingerprint: p.plan.fingerprint }))

const VERDICT = {
  fix: { label: "Ready to generate", tone: "info" },
  correct: { label: "Already correct", tone: "ok" },
  manual: { label: "Copy schema", tone: "info" },
  needs_review: { label: "Needs review", tone: "warn" },
  needs_answer: { label: "Needs your answer", tone: "warn" },
}
export function rowStatus(p) {
  if (p.state === "pending") return { label: "Waiting", tone: "muted" }
  if (p.state === "checking") return { label: "Checking…", tone: "muted" }
  if (p.state === "failed") return { label: "Could not read", tone: "bad" }
  if (p.outcome === "fixed") return { label: "Fixed", tone: "ok" }
  if (p.outcome === "undone") return { label: "Undone", tone: "muted" }
  if (p.outcome === "failed") return { label: "Not applied", tone: "bad" }
  if (GENERATED.includes(p.outcome)) return { label: "Generated", tone: "info" }
  if (p.check?.verdict === "manual" && !p.paste) return { label: "Needs a change by you", tone: "warn" }
  return VERDICT[p.check?.verdict] || { label: "–", tone: "muted" }
}

/** Fixed / Skipped / Failed, every page exactly once, each with its reason. */
export function reportOf(view) {
  const out = { fixed: [], undone: [], failed: [], skipped: [] }
  for (const p of view.pages) {
    if (p.blocked || isCorrect(p)) continue // each said once, outside this list
    if (p.outcome === "fixed") out.fixed.push({ page: p, reason: `Now ${typesText(p.chosenType ? [p.chosenType] : p.check?.recommended)}. Checked on your live page.${p.recheck === "skipped" ? " The issue count updates with the next audit." : ""}` })
    else if (p.outcome === "undone") out.undone.push({ page: p, reason: "The original schema is back." })
    else if (p.outcome === "failed") out.failed.push({ page: p, reason: p.fixError?.message || p.message || "The change could not be applied." })
    else if (p.state === "failed") out.failed.push({ page: p, reason: p.error?.message || "Odito could not read this page." })
    else out.skipped.push({ page: p, reason: p.check?.note || (p.outcome === "skipped" ? p.message : null) || "You did not choose this page." })
  }
  return out
}
