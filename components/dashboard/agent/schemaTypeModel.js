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

export const fixablePages = (view) => view.pages.filter((p) => p.state === "checked" && p.check?.verdict === "fix" && !p.needsUpdate && !["fixed", "ready", "changed"].includes(p.outcome))
/** Pages Odito is not sure about: prepared one by one after the owner's OK, never with "all". */
export const isReview = (p) => p.check?.verdict === "needs_review"
export const reviewPages = (view) => view.pages.filter((p) => p.state === "checked" && isReview(p) && !p.needsUpdate && !["fixed", "ready", "changed"].includes(p.outcome))
export const isCorrect = (p) => p.check?.verdict === "correct" && !p.outcome
/** Every page that still needs a change comes with ready schema; pages the plugin cannot write come first. */
export const pastePages = (view) => view.pages.filter((p) => p.paste).sort((a, b) => (b.check?.verdict === "manual") - (a.check?.verdict === "manual"))
/** Service pages whose service is unclear: the owner names it, Odito never guesses. */
export const questionPages = (view) => view.pages.filter((p) => p.question && !p.needsUpdate && !["fixed", "ready", "changed"].includes(p.outcome))
export const readyPages = (view) => view.pages.filter((p) => ["ready", "changed"].includes(p.outcome) && p.plan)
/** What the server needs to record the approval of the exact version on screen. */
export const approvalsFor = (list) => list.map((p) => ({ url: p.url, planId: p.plan.id, fingerprint: p.plan.fingerprint }))

const VERDICT = {
  fix: { label: "Can be fixed", tone: "info" },
  correct: { label: "Already correct", tone: "ok" },
  manual: { label: "Ready to paste", tone: "info" },
  needs_review: { label: "Needs your OK", tone: "warn" },
  needs_answer: { label: "Needs your answer", tone: "warn" },
}
export function rowStatus(p) {
  if (p.state === "pending") return { label: "Waiting", tone: "muted" }
  if (p.state === "checking") return { label: "Checking…", tone: "muted" }
  if (p.state === "failed") return { label: "Could not read", tone: "bad" }
  if (p.outcome === "fixed") return { label: "Fixed", tone: "ok" }
  if (p.outcome === "undone") return { label: "Undone", tone: "muted" }
  if (p.outcome === "failed") return { label: "Not applied", tone: "bad" }
  if (p.needsUpdate) return { label: "Update plugin", tone: "warn" }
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
    else out.skipped.push({ page: p, reason: (p.needsUpdate ? "Needs a newer Odito plugin." : null) || p.check?.note || (p.outcome === "skipped" ? p.message : null) || "You did not choose this page." })
  }
  return out
}
