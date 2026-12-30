// Author & Schema Auto-Fix (WordPress): turns the backend plan into what the panel shows. Pure, no React. Every
// verdict is the server's: an issue is "Fixed" only when the server says the fresh crawl verified it.

export const AUTHOR_FIX_ISSUE_IDS = Object.freeze([
  "invalid_schema_type", "article_schema", "author_name_bio", "person_schema_linked", "author_photo", "multiple_h1_tags", "heading_hierarchy_skipped",
])

export const ISSUE_LABELS = {
  invalid_schema_type: "Schema type doesn't match page",
  article_schema: "Article schema",
  author_name_bio: "Author name and bio",
  person_schema_linked: "Author expertise in schema",
  author_photo: "Author photo",
  multiple_h1_tags: "More than one H1",
  heading_hierarchy_skipped: "Skipped heading levels",
}

/**
 * The fix card's title follows the issue it was opened for: one WordPress fix engine handles headings, author details
 * and schema, but "author & schema" on a headings issue reads as the wrong fix.
 */
export function fixTitleOf(issueKey) {
  if (["multiple_h1_tags", "heading_hierarchy_skipped", "heading_hierarchy_template"].includes(issueKey)) return "Fix via WordPress: headings"
  if (["author_name_bio", "author_photo", "person_schema_linked"].includes(issueKey)) return "Fix via WordPress: author details"
  if (["invalid_schema_type", "article_schema"].includes(issueKey)) return "Fix via WordPress: page schema"
  return "Fix via WordPress: author & schema"
}

const FIELD_LABELS = {
  display_name: "real name", bio: "short bio", job_title: "job title", knows_about: "topics", same_as: "profile links",
  works_for_site: "whether they work for this site", avatar: "photo",
}

const SCHEMA_FIELD_LABELS = {
  headline: "headline", author: "author", datePublished: "date published", dateModified: "date modified", image: "image",
  publisher: "publisher", mainEntityOfPage: "main page", name: "name", url: "profile URL", jobTitle: "job title",
  knowsAbout: "topics", description: "bio", sameAs: "profile links", worksFor: "employer",
}

const SERVICE_FIELD_LABELS = { url: "address", serviceType: "service type", areaServed: "area served" }

const SEO_PLUGIN_LABELS = { rank_math: "Rank Math", yoast: "Yoast SEO", none: "no SEO plugin" }
const BUILDER_LABELS = { gutenberg: "the block editor", classic: "the classic editor", divi: "Divi" }

/** Per-issue status shown to the owner (status key -> label + tone). */
const DISPLAY = {
  // after apply (the result decides)
  verified: { label: "Fixed", tone: "ok" },
  verifying: { label: "Checking your page", tone: "info" },
  applied: { label: "Checking your page", tone: "info" },
  verify_pending: { label: "Check pending", tone: "warn" },
  verify_failed: { label: "Could not check", tone: "warn" },
  verification_failed: { label: "Not confirmed on the page", tone: "bad" },
  apply_uncertain: { label: "Not confirmed by WordPress", tone: "warn" },
  rolled_back: { label: "Rolled back", tone: "muted" },
  conflict_detected: { label: "Not applied", tone: "bad" },
  apply_failed: { label: "Not applied", tone: "bad" },
  permission_denied: { label: "Not applied", tone: "bad" },
  // before apply (the plan decides)
  auto_fix: { label: "Ready to fix", tone: "info" },
  approval_required: { label: "Approval required", tone: "warn" },
  needs_input: { label: "Needs your input", tone: "warn" },
  offer: { label: "Recommended fix", tone: "info" },
  manual_required: { label: "Manual", tone: "muted" },
  false_positive: { label: "False positive", tone: "ok" },
  pass: { label: "Passes", tone: "ok" },
  not_applicable: { label: "Not applicable", tone: "muted" },
}

const PLAN_LABELS = {
  planning: { label: "Planning", tone: "info" },
  preview_failed: { label: "Preview failed", tone: "bad" },
  previewed: { label: "Ready to apply", tone: "info" },
  awaiting_approval: { label: "Waiting for your approval", tone: "warn" },
  approved: { label: "Approved", tone: "info" },
  applying: { label: "Applying", tone: "info" },
  verifying: { label: "Checking your page", tone: "info" },
  verified: { label: "Fixed and verified", tone: "ok" },
  partially_verified: { label: "Partly fixed", tone: "warn" },
  needs_review: { label: "Needs review", tone: "warn" },
  rolled_back: { label: "Rolled back", tone: "muted" },
  failed: { label: "Not applied", tone: "bad" },
  superseded: { label: "Replaced by a newer preview", tone: "muted" },
}

/**
 * The page's ONE status, computed by the server (fixPlanService.pageStatusOf) and also given to the agent's chat:
 * the badge, the Apply controls and the fix-cards heading read only this. "Detected: Rank Math" never drives it.
 */
export const PAGE_STATUS_LABELS = {
  pending: { label: "Not checked yet", tone: "muted" },
  checking: { label: "Checking the page", tone: "info" },
  failed: { label: "Failed", tone: "bad" },
  no_changes: { label: "No changes needed", tone: "ok" },
  needs_input: { label: "Needs your input", tone: "warn" },
  manual: { label: "Manual fix", tone: "muted" },
  ready: { label: "Ready to apply", tone: "info" },
  applying: { label: "Applying", tone: "info" },
  applied_verified: { label: "Applied", tone: "ok" },
  needs_review: { label: "Needs review", tone: "warn" },
  rolled_back: { label: "Rolled back", tone: "muted" },
}
// Plan statuses before apply: their badge is the page status (what the plan holds), not the plan lifecycle step.
const PRE_APPLY = new Set(["previewed", "awaiting_approval", "approved"])

/** The page status of a plan from the API; null (no plan) = not checked yet. */
export const pageStatusOfPlan = (plan) => (plan ? plan.pageStatus || null : "pending")

/** "4 pages · 1 ready to apply · 1 no changes needed · 2 not checked yet" from the pages' statuses (null = loading). */
export function fixCardsSummary(statuses) {
  const order = ["ready", "needs_input", "manual", "checking", "applying", "applied_verified", "needs_review", "rolled_back", "failed", "no_changes", "pending"]
  const counts = new Map()
  for (const st of statuses) if (st) counts.set(st, (counts.get(st) || 0) + 1)
  const parts = order.filter((k) => counts.has(k)).map((k) => `${counts.get(k)} ${PAGE_STATUS_LABELS[k].label.toLowerCase()}`)
  return [`${statuses.length} ${statuses.length === 1 ? "page" : "pages"}`, ...parts].join(" · ")
}

const ROLLBACKABLE = new Set(["verified", "verifying", "applied", "verify_pending", "verify_failed", "verification_failed", "apply_uncertain"])
const WRITE_ISSUE_STATUSES = new Set(["auto_fix", "approval_required"])

const short = (v, n = 80) => {
  const s = typeof v === "string" ? v : Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : x?.["@id"] || "")).join(", ") : v?.["@id"] || JSON.stringify(v)
  return s.length > n ? `${s.slice(0, n - 1)}…` : s
}

/** One line per schema change, in plain words. */
export function schemaChangesOf(ops) {
  const out = []
  for (const op of ops || []) {
    if (op.op === "schema_evidence.update") {
      const who = op.entity === "person" ? `Author (Person${op.fields?.name ? `: ${op.fields.name}` : ""})` : op.entity === "article" ? "Article" : op.entity
      const fields = Object.entries(op.fields || {}).map(([k, v]) => ({ field: SCHEMA_FIELD_LABELS[k] || k, value: short(v) }))
      out.push({ key: `${op.entity}:${op.node_id}`, title: `${op.create ? "Adds" : "Updates"} ${who}`, fields })
    } else if (op.op === "jsonld.set_type") {
      out.push({ key: `type:${op.node_id}`, title: `Changes the page type from ${(op.from || []).join(", ") || "none"} to ${op.to}`, fields: [], nodeId: op.node_id })
    } else if (op.op === "jsonld.service_node") {
      const fields = Object.entries(op.fields || {}).map(([k, v]) => ({ field: SERVICE_FIELD_LABELS[k] || k, value: short(v) }))
      out.push({ key: `service:${op.node_id}`, title: `${op.create ? "Adds a Service item" : "Completes the Service item"} and links the page to it`, fields, nodeId: op.node_id })
    } else if (op.op === "jsonld.remove_node") {
      const fields = Object.entries(op.preview || {}).map(([k, v]) => ({ field: SCHEMA_FIELD_LABELS[k] || k, value: short(v) }))
      out.push({ key: `remove:${op.node_id}`, title: `Removes a ${(op.types || []).join(", ") || "schema"} item that does not belong on this page`, fields, removed: true, nodeId: op.node_id })
    }
  }
  return out
}

function displayOf(issue, result) {
  if (result && result.status !== "skipped") {
    // confirmed by reading the live page back after the write (no crawl): "Applied"
    if (result.status === "verified" && result.checkedBy === "live_read") return { key: "verified", label: "Applied", tone: "ok" }
    const d = DISPLAY[result.status] || { label: result.status, tone: "muted" }
    if (result.status === "rolled_back" && result.autoRolledBack) return { key: "rolled_back", label: "Rolled back automatically", tone: "warn" }
    return { key: result.status, ...d }
  }
  return { key: issue.status, ...(DISPLAY[issue.status] || { label: issue.status, tone: "muted" }) }
}

/** The fields the owner must supply for this issue (from author_meta.request ops), de-duplicated, in plain words. */
function inputsOf(ops) {
  const fields = []
  for (const op of ops || []) {
    if (op.op !== "author_meta.request") continue
    for (const f of op.fields || []) if (!fields.includes(f)) fields.push(f)
  }
  return fields
}

export function getAuthorFixModel(plan) {
  if (!plan) return { loaded: false, empty: true }
  const results = new Map((plan.results || []).map((r) => [r.issueKey, r]))
  const issues = (plan.issues || []).map((issue) => {
    const result = results.get(issue.key) || null
    const display = displayOf(issue, result)
    const manual = (issue.ops || []).filter((o) => o.op === "manual.instruction").map((o) => ({ code: o.code, text: o.text }))
    const offer = (issue.ops || []).find((o) => o.op === "author_box.enable_offer") || null
    const inputs = inputsOf(issue.ops)
    const suggestions = (issue.ops || []).find((o) => o.op === "author_meta.request" && o.suggestions?.knows_about)?.suggestions?.knows_about || []
    return {
      key: issue.key,
      label: ISSUE_LABELS[issue.key] || issue.key,
      planStatus: issue.status,
      display,
      reasons: issue.reasons || [],
      notes: issue.notes || [],
      manual,
      offer: offer ? { userId: offer.author_user_id, preview: offer.preview || null, requires: offer.requires || [] } : null,
      inputs: inputs.map((f) => ({ field: f, label: FIELD_LABELS[f] || f.replace(/_/g, " ") })),
      topicSuggestions: suggestions,
      authorUserId: (issue.ops || []).find((o) => o.author_user_id)?.author_user_id || null,
      schemaChanges: WRITE_ISSUE_STATUSES.has(issue.status) ? schemaChangesOf(issue.ops) : [],
      headingChanges: WRITE_ISSUE_STATUSES.has(issue.status) ? (issue.ops || []).filter((o) => o.op === "heading.retag" || o.op === "builder.heading_level").length : 0,
      approval: issue.approval || null,
      validationProblems: issue.validation && !issue.validation.passed ? issue.validation.problems || [] : [],
      result,
      resultMessage: result?.message || null,
      canRollback: Boolean(result && ROLLBACKABLE.has(result.status)),
    }
  })
  const job = plan.job || null
  const running = job?.state === "running"
  const writable = issues.filter((i) => WRITE_ISSUE_STATUSES.has(i.planStatus))
  const applied = issues.some((i) => i.result && i.result.status !== "skipped")
  const verification = plan.verification || null
  const pageStatus = plan.pageStatus || null
  // Before apply the badge is the page status; a plan without one (an older server) never claims "Ready to apply".
  const preApplyLabel = pageStatus ? PAGE_STATUS_LABELS[pageStatus] : plan.status === "previewed" ? { label: "Previewed", tone: "muted" } : null
  const readyLabel = pageStatus === "ready" ? PLAN_LABELS[plan.status] : preApplyLabel
  return {
    loaded: true,
    id: plan.id,
    status: plan.status,
    planLabel: plan.status === "verified" && (plan.results || []).some((r) => r.status === "verified") && (plan.results || []).every((r) => r.status !== "verified" || r.checkedBy === "live_read")
      ? { label: "Applied", tone: "ok" }
      : (PRE_APPLY.has(plan.status) && readyLabel) || PLAN_LABELS[plan.status] || { label: plan.status, tone: "muted" },
    pageStatus,
    // checked, and nothing to change on this page: the reason in plain words (e.g. not an article page)
    noChanges: pageStatus === "no_changes" ? { reason: plan.pageStatusReason || null } : null,
    appliedOnly: (plan.results || []).some((r) => r.checkedBy === "live_read"),
    fingerprint: plan.fingerprint,
    pageUrl: plan.pageUrl,
    setup: [SEO_PLUGIN_LABELS[plan.seoPlugin] || plan.seoPlugin, BUILDER_LABELS[plan.builder] || plan.builder].filter(Boolean).join(" · "),
    issues,
    outline: plan.outline && plan.outline.changes > 0 ? plan.outline : null,
    // the page's JSON-LD now and as recommended: { before, after, byIssue: { [key]: [{ nodeId, before, after }] } }
    schema: plan.schema || null,
    approvalReasons: plan.approval?.reasons || [],
    running,
    jobKind: running ? job.kind : null,
    jobError: job?.state === "failed" && job.error?.code ? job.error : null,
    writableCount: writable.length,
    needsApproval: plan.status === "awaiting_approval",
    // Only a page with concrete proposed changes can be approved / applied.
    canApply: !running && pageStatus === "ready" && PRE_APPLY.has(plan.status) && writable.length > 0,
    canPreview: !running,
    canReverify: !running && applied && ["verifying", "verified", "partially_verified", "needs_review"].includes(plan.status),
    canRollbackAll: !running && issues.some((i) => i.canRollback),
    verification: verification ? {
      attempts: verification.attempts || 0,
      maxRetries: verification.maxRetries || 3,
      nextRetryAt: verification.nextRetryAt || null,
      lastError: verification.lastError || null,
      checkedAt: verification.checkedAt || null,
    } : null,
    needsProfile: issues.some((i) => i.inputs.length > 0 && !i.result),
  }
}

const JOB_LABELS = {
  preview: "Reading your page and planning the fixes…",
  apply: "Writing the approved changes to WordPress…",
  reverify: "Checking your live page with a fresh crawl… This takes up to 4 minutes.",
}
export const jobLabel = (kind) => JOB_LABELS[kind] || "Working…"

/** Error text for a failed request or job: never blames the owner, always says what to do next. */
export function describeAuthorFixError(error) {
  if (!error) return null
  const code = error.code || error?.data?.code
  const update = code === "BRIDGE_UPDATE_REQUIRED" || error.action === "update_bridge"
  const map = {
    FIX_BUSY: { title: "Another step is still running", message: "Odito is already working on this page. Wait for it to finish, then try again.", tone: "warn" },
    PLAN_CHANGED: { title: "The page changed", message: "Your page changed since this preview, so Odito made a new plan. Review it and approve again.", tone: "warn" },
    PLAN_NOT_APPLICABLE: { title: "This plan can't be applied now", message: "Preview the fixes again to get a current plan.", tone: "warn" },
    PROFILE_CHANGED: { title: "The profile was changed in WordPress", message: error.message, tone: "warn" },
    CRAWL_BUSY: { title: "A site audit is running", message: "Odito is auditing this site right now. Preview again when the audit has finished.", tone: "warn" },
    CRAWL_PAGE_BUSY: { title: "This page is already being checked", message: "Odito is crawling this page right now. Preview again in a minute or two.", tone: "warn" },
    // The server says how long the check has waited; the page crawler is probably not running.
    CRAWL_QUEUE_STUCK: { title: "The page check hasn't started", message: error.message || "A check of this page is queued but has not started. Odito's page crawler may not be running.", tone: "warn" },
    CRAWL_TIMEOUT: { title: "The crawl took too long", message: "Odito could not crawl the page in time. Try again in a few minutes.", tone: "warn" },
    JOB_INTERRUPTED: { title: "This step was interrupted", message: "The server restarted while it was running. Start it again.", tone: "warn" },
  }
  if (update) return { title: "Update the Odito plugin", message: error.message, tone: "warn", updatePlugin: true }
  if (map[code]) return map[code]
  // Unexpected: say what happened and what to do, and keep the technical details one click away for support.
  return {
    title: "Odito could not finish this step",
    message: `${error.message ? `${String(error.message).replace(/\.$/, "")}. ` : ""}Try again in a moment; if it keeps failing, copy the error details for support.`,
    tone: "bad",
    technical: true,
    details: [code && `code: ${code}`, error.status && `status: ${error.status}`, error.message && `message: ${error.message}`].filter(Boolean).join("\n") || "unknown error",
  }
}
