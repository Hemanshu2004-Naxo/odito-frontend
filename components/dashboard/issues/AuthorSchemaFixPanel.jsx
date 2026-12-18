"use client"

import { memo, useEffect, useMemo, useRef, useState } from "react"
import { ArrowRight, ChevronDown, Loader2, RotateCcw, ShieldCheck, UserRound } from "lucide-react"
import { Switch } from "@/components/ui/switch"
import {
  useApplyAuthorFix, useAuthorSchemaFixPlan, usePreviewAuthorFix, useReverifyAuthorFix, useRollbackAuthorFix, useSetAuthorBox,
} from "@/hooks/useAuthorSchemaFix"
import { ConfirmDialog } from "../agent/parts"
import AuthorProfileForm from "./AuthorProfileForm"
import { describeAuthorFixError, fixTitleOf, getAuthorFixModel, jobLabel } from "./authorSchemaFix"
import { BODY, BTN, CARD, DANGER, ErrorNotice, INSET, LABEL, META, PRIMARY, StatusChip, scrollToEl, useAfterDelay } from "./authorFixUi"

// Author & Schema Auto-Fix (WordPress): preview from a fresh crawl -> approve the exact plan -> apply -> the fresh crawl
// checks each issue -> roll back per issue or the whole fix. Every status shown is the server's.

const QUIET = new Set(["pass", "not_applicable"])
const SPIN = "animate-spin motion-reduce:animate-none"
const pathOf = (u) => { try { return new URL(u).pathname || u } catch { return u || "this page" } }

function Outline({ outline, issueKey = null }) {
  const mine = (h) => h.changed && (!issueKey || h.issueKey === issueKey)
  const count = outline.after.filter(mine).length
  return (
    <div data-testid={issueKey ? `author-fix-outline-${issueKey}` : "author-fix-outline"}>
      <p className={`${LABEL} mb-2`}>Heading outline: before and after ({count} {count === 1 ? "change" : "changes"})</p>
      <ol className="space-y-1 rounded-lg border border-border bg-background/50 p-2">
        {outline.after.map((raw, i) => {
          const before = outline.before[i]
          const h = mine(raw) ? raw : { ...raw, level: raw.changed ? raw.level : before.level, changed: false }
          return (
            <li key={i} className="flex min-w-0 items-start gap-2 text-[14px] leading-[1.5]" style={{ paddingLeft: `${Math.max(0, (Math.min(before.level, h.level) || 1) - 1) * 12}px` }}>
              <span className={`mt-0.5 inline-flex shrink-0 items-center gap-1 rounded px-1 font-mono text-[12px] leading-[1.6] ${h.changed ? "bg-[rgba(255,183,3,0.12)] text-[#ffb703]" : "bg-muted text-muted-foreground"}`}>
                {h.changed ? <>H{before.level} <ArrowRight size={12} aria-label="becomes" /> H{h.level}</> : `H${h.level}`}
              </span>
              <span className={`min-w-0 break-words ${h.changed ? "font-semibold text-foreground" : "text-foreground/80"}`}>{h.text}</span>
            </li>
          )
        })}
      </ol>
      <p className={`${META} mt-2`}>Only the heading levels change. Text, links and styling stay as they are, and WordPress keeps a revision of the post.</p>
    </div>
  )
}

function AuthorBoxOffer({ offer, onToggle, busy, error }) {
  const p = offer.preview || {}
  return (
    <div className={`${INSET} mt-4`} data-testid="author-box-offer">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[14px] font-semibold text-foreground">Recommended: show Odito&apos;s author box</p>
          <p className={META}>Adds the author&apos;s photo, name and bio under this author&apos;s posts. Off until you turn it on; turn it off any time.</p>
        </div>
        <Switch checked={false} disabled={busy || offer.requires.length > 0} onCheckedChange={(v) => onToggle(v)} aria-label="Show Odito's author box on this author's posts" className="mt-1 shrink-0" />
      </div>
      {offer.requires.length > 0 && <p className="mt-2 text-[14px] text-[#ffb703]">Complete the author profile first: the box needs a real name and a bio.</p>}
      {error && <p role="alert" className="mt-2 text-[14px] text-[#ff6080]">{error}</p>}
      <p className={`${LABEL} mt-4 mb-1`}>Live preview</p>
      <div className="flex gap-4 border-t border-border pt-4" aria-label="Author box preview">
        {p.image?.url
          ? <img src={p.image.url} alt={p.image.alt || p.name} width={48} height={48} className="size-12 shrink-0 rounded-full object-cover" />
          : <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"><UserRound size={20} aria-hidden="true" /></span>}
        <div className="min-w-0">
          <p className="text-[14px] font-semibold text-foreground">{p.name || "Author name"}{p.job_title && <span className="block text-[12px] font-normal text-muted-foreground">{p.job_title}</span>}</p>
          <p className={BODY}>{p.bio || "The author's bio appears here."}</p>
        </div>
      </div>
    </div>
  )
}

const pretty = (v) => JSON.stringify(v, null, 2)

/** Current vs recommended JSON-LD: one schema item, or the whole page graph. */
function SchemaCompare({ issueKey, nodes, schema }) {
  const [view, setView] = useState("after")
  const [whole, setWhole] = useState(false)
  const [copied, setCopied] = useState(false)
  const pick = (side) => (whole
    ? { "@context": "https://schema.org", "@graph": schema[side] }
    : nodes.length === 1 ? nodes[0][side] : nodes.map((n) => n[side]))
  const value = pick(view)
  const removed = !whole && view === "after" && nodes.every((n) => n.after == null)
  const text = removed ? "" : pretty(value)
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* clipboard blocked: nothing to do */ }
  }
  const tab = (key, label) => (
    <button type="button" role="tab" aria-selected={view === key} onClick={() => setView(key)}
      className={`min-h-[36px] rounded-md px-3 text-[14px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa] ${view === key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
      {label}
    </button>
  )
  return (
    <div className="mt-4" data-testid={`author-fix-schema-${issueKey}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label="Schema version" className="inline-flex gap-1 rounded-lg bg-muted p-1">
          {tab("before", "Current")}
          {tab("after", "Recommended")}
        </div>
        <div className="flex items-center gap-2">
          <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-[14px] text-muted-foreground">
            <input type="checkbox" className="size-4 accent-[#7730ed]" checked={whole} onChange={(e) => setWhole(e.target.checked)} />
            Whole page schema
          </label>
          {!removed && <button type="button" className={`${BTN} min-h-[36px] px-3 py-1`} onClick={copy}>{copied ? "Copied" : "Copy JSON"}</button>}
        </div>
      </div>
      {removed
        ? <p className={`${BODY} mt-2 rounded-lg border border-dashed border-border p-4`} data-testid={`author-fix-schema-removed-${issueKey}`}>Recommended: this item is removed from the page&apos;s schema. Switch to Current to see what is removed.</p>
        : <pre className="mt-2 max-h-[420px] overflow-auto rounded-lg border border-border bg-background/50 p-4 font-mono text-[12px] leading-[1.6] text-foreground" tabIndex={0} aria-label={`${view === "after" ? "Recommended" : "Current"} schema`} data-testid={`author-fix-schema-json-${issueKey}`}>{text}</pre>}
      <p className={`${META} mt-2`}>{view === "after" ? "What search engines will read after the fix." : "What the page outputs today."}</p>
    </div>
  )
}

/** "Show the changes": the exact schema items and heading levels this fix writes, collapsed by default. */
function ChangesDropdown({ issue, outline, schema }) {
  const [open, setOpen] = useState(false)
  const headingOutline = outline && issue.headingChanges > 0 && outline.after.some((h) => h.changed && h.issueKey === issue.key) ? outline : null
  if (!(issue.schemaChanges.length > 0 || issue.headingChanges > 0)) return null
  const panelId = `author-fix-changes-${issue.key}`
  const parts = [
    issue.schemaChanges.length > 0 && `${issue.schemaChanges.length} schema ${issue.schemaChanges.length === 1 ? "change" : "changes"}`,
    issue.headingChanges > 0 && `${issue.headingChanges} heading level ${issue.headingChanges === 1 ? "change" : "changes"}`,
  ].filter(Boolean).join(", ")
  return (
    <div className="mt-4 rounded-lg border border-border">
      <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((v) => !v)}
        className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-4 py-2 text-left text-[14px] font-medium text-foreground hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]"
        data-testid={`author-fix-changes-toggle-${issue.key}`}>
        <span>{open ? "Hide the changes" : "Show the changes"} <span className="font-normal text-muted-foreground">({parts})</span></span>
        <ChevronDown size={16} aria-hidden="true" className={`shrink-0 transition-transform duration-150 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div id={panelId} className="space-y-4 border-t border-border p-4" data-testid={panelId}>
          {issue.schemaChanges.length > 0 && (
            <div>
              <p className={`${LABEL} mb-1`}>Schema changes</p>
              <ul className="space-y-2">
                {issue.schemaChanges.map((c) => (
                  <li key={c.key} className="text-[14px] text-foreground">
                    {c.title}
                    {c.nodeId && <span className="block break-all text-[12px] text-muted-foreground">Schema item: {c.nodeId}</span>}
                    {c.fields.length > 0 && (
                      <>
                        {c.removed && <span className="mt-1 block text-[12px] text-muted-foreground">What is removed from the page&apos;s structured data:</span>}
                        <ul className="mt-1 space-y-1 pl-4">{c.fields.map((f) => <li key={f.field} className={`break-words text-[14px] text-muted-foreground ${c.removed ? "line-through decoration-[#ff6080]/60" : ""}`}><span className="text-foreground/80">{f.field}:</span> {f.value}</li>)}</ul>
                      </>
                    )}
                  </li>
                ))}
              </ul>
              {schema?.byIssue?.[issue.key]?.length > 0
                ? <SchemaCompare issueKey={issue.key} nodes={schema.byIssue[issue.key]} schema={schema} />
                : <p className={`${BODY} mt-2`} data-testid={`author-fix-schema-missing-${issue.key}`}>Odito has no saved copy of this page&apos;s schema to show here. Preview again to see the current and recommended schema.</p>}
              <p className={`${META} mt-2`}>Odito changes only the structured data search engines read. What visitors see on the page stays the same.</p>
            </div>
          )}
          {issue.headingChanges > 0 && (headingOutline
            ? <Outline outline={headingOutline} issueKey={issue.key} />
            : <p className={BODY}>{issue.headingChanges} heading level {issue.headingChanges === 1 ? "change" : "changes"}. Preview again to see the before and after outline.</p>)}
        </div>
      )}
    </div>
  )
}

function IssueCard({ issue, primary, onRollback, onProfile, busy, boxProps, outline, schema }) {
  return (
    <li className={`${CARD} ${primary ? "border-[rgba(167,139,250,0.45)]" : ""}`} data-testid={`author-fix-issue-${issue.key}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-[16px] font-semibold leading-[1.25] text-foreground">{issue.label}</h4>
        <StatusChip tone={issue.display.tone} data-testid={`author-fix-status-${issue.key}`}>{issue.display.label}</StatusChip>
      </div>
      {issue.resultMessage && <p className={`${BODY} mt-2`} role="status">{issue.resultMessage}</p>}
      {!issue.resultMessage && issue.reasons.length > 0 && (
        <ul className="mt-2 list-disc space-y-1 pl-4">{issue.reasons.slice(0, 3).map((r, i) => <li key={i} className={BODY}>{r}</li>)}</ul>
      )}
      {issue.display.key === "false_positive" && <p className={`${META} mt-1`}>The live page already meets this check. Nothing will be changed.</p>}
      {issue.approval?.reason === "large_heading_change" && !issue.result && (
        <p className="mt-2 text-[14px] text-[#ffb703]">{issue.approval.headings_changed} headings change on this page. Open "Show the changes" to review the outline before approving.</p>
      )}
      {!issue.result && <ChangesDropdown issue={issue} outline={outline} schema={schema} />}
      {issue.validationProblems.length > 0 && <ul className="mt-2 list-disc pl-4">{issue.validationProblems.map((p, i) => <li key={i} className="text-[14px] text-[#ff6080]">{p}</li>)}</ul>}
      {issue.manual.length > 0 && (
        <div className="mt-4" data-testid={`author-fix-manual-${issue.key}`}>
          <p className={`${LABEL} mb-1`}>What to do</p>
          <ol className="list-decimal space-y-1 pl-4">{issue.manual.map((m) => <li key={m.code} className={BODY}>{m.text}</li>)}</ol>
        </div>
      )}
      {issue.inputs.length > 0 && !issue.result && (
        <div className="mt-4">
          <p className={BODY}>Odito needs the author&apos;s {issue.inputs.map((f) => f.label).join(", ")}.</p>
          <button type="button" className={`${BTN} mt-2`} onClick={onProfile}><UserRound size={16} aria-hidden="true" /> Complete the author profile</button>
        </div>
      )}
      {issue.offer && !issue.result && <AuthorBoxOffer offer={issue.offer} {...boxProps} />}
      {issue.notes.length > 0 && <ul className="mt-2 space-y-1">{issue.notes.map((n, i) => <li key={i} className={META}>{n}</li>)}</ul>}
      {issue.canRollback && (
        <button type="button" className={`${DANGER} mt-4`} disabled={busy} onClick={(e) => onRollback(issue, e.currentTarget)}><RotateCcw size={16} aria-hidden="true" /> Roll back this fix</button>
      )}
    </li>
  )
}

const AuthorSchemaFixPanel = memo(function AuthorSchemaFixPanel({ projectId, task }) {
  const taskId = task?._id
  const planQuery = useAuthorSchemaFixPlan(projectId, taskId, { enabled: !!taskId })
  const preview = usePreviewAuthorFix(projectId, taskId)
  const apply = useApplyAuthorFix(projectId, taskId)
  const reverify = useReverifyAuthorFix(projectId, taskId)
  const rollback = useRollbackAuthorFix(projectId, taskId)
  const box = useSetAuthorBox(projectId, taskId)
  const [approved, setApproved] = useState(false)
  const [confirm, setConfirm] = useState(null) // { issueKeys | all, title }
  const [showProfile, setShowProfile] = useState(false)
  const returnFocus = useRef(null)
  const profileRef = useRef(null)
  const submitting = useRef(false)

  const model = useMemo(() => getAuthorFixModel(planQuery.data), [planQuery.data])
  // An approval is for exactly the plan on screen: a new plan (new fingerprint) clears the tick.
  useEffect(() => { setApproved(false) }, [model.fingerprint])
  useEffect(() => { if (showProfile) scrollToEl(profileRef.current) }, [showProfile])
  // Loaders appear only for waits over ~100ms, so a quick answer does not flicker.
  const slowLoad = useAfterDelay(planQuery.isLoading)
  const slowPreview = useAfterDelay(preview.isPending)
  const slowApply = useAfterDelay(apply.isPending)
  const slowReverify = useAfterDelay(reverify.isPending)

  const busy = model.running || preview.isPending || apply.isPending || reverify.isPending || rollback.isPending || box.isPending
  const actionError = describeAuthorFixError(preview.error || apply.error || reverify.error || rollback.error)
  const jobError = model.jobError ? describeAuthorFixError(model.jobError) : null
  const loadError = planQuery.isError ? describeAuthorFixError(planQuery.error) : null

  const startPreview = () => { if (!busy) { apply.reset(); rollback.reset(); preview.mutate() } }
  const submit = () => {
    if (submitting.current || busy) return
    if (!approved) { document.getElementById("author-fix-approve")?.focus(); return }
    submitting.current = true
    apply.mutate({ planId: model.id, fingerprint: model.fingerprint, needsApproval: model.needsApproval }, { onSettled: () => { submitting.current = false; setApproved(false) } })
  }
  const askRollback = (issue, el) => { returnFocus.current = el; setConfirm({ issueKeys: [issue.key], title: `Roll back "${issue.label}"?`, label: "Roll back fix" }) }
  const askRollbackAll = (el) => { returnFocus.current = el; setConfirm({ all: true, title: `Roll back every fix Odito made on ${pathOf(model.pageUrl)}?`, label: "Roll back all fixes" }) }
  const doRollback = () => rollback.mutate(confirm.all ? { all: true } : { issueKeys: confirm.issueKeys }, { onSettled: () => setConfirm(null) })
  const toggleBox = (userId) => (enabled) => box.mutate({ userId, enabled })

  if (!taskId) return null
  const primaryKey = task.issueKey
  const shown = model.loaded ? [...model.issues.filter((i) => !QUIET.has(i.display.key))].sort((a, b) => (a.key === primaryKey ? -1 : b.key === primaryKey ? 1 : 0)) : []
  const quiet = model.loaded ? model.issues.filter((i) => QUIET.has(i.display.key)) : []

  return (
    <section className="mt-4 space-y-4" aria-labelledby="author-fix-title" data-testid="author-schema-fix-panel">
      <div className={CARD}>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 id="author-fix-title" className={LABEL}>{fixTitleOf(task?.issueKey)}</h3>
          {model.loaded && <StatusChip tone={model.planLabel.tone} data-testid="author-fix-lifecycle">{model.planLabel.label}</StatusChip>}
        </div>
        <p className={BODY}>Odito plans the exact changes from the page data it already has, writes only what you approve, then reads your live page back to confirm each change is there. A change that is not on the page is rolled back automatically.</p>
        {model.setup && <p className={`${META} mt-1`}>Detected: {model.setup}</p>}
      </div>

      {planQuery.isLoading && slowLoad && (
        <div className={`${CARD} space-y-2`} role="status" aria-label="Loading the fix" data-testid="author-fix-loading">
          {[0, 1, 2].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />)}
        </div>
      )}
      {loadError && <ErrorNotice info={loadError} onRetry={() => planQuery.refetch()} retryLabel="Load the fix again" />}

      {!planQuery.isLoading && !loadError && !model.loaded && (
        <div className={CARD} data-testid="author-fix-empty">
          <h4 className="text-[16px] font-semibold leading-[1.25] text-foreground">Not checked yet</h4>
          <p className={`${BODY} mt-1`}>Preview this page to see exactly what Odito would change on it. Nothing is changed until you approve.</p>
          <button type="button" className={`${PRIMARY} mt-4 w-full`} onClick={startPreview} disabled={preview.isPending}>
            {slowPreview ? <><Loader2 size={16} className={SPIN} aria-hidden="true" /> Starting preview…</> : "Preview"}
          </button>
        </div>
      )}

      {model.running && (
        <div className={`${CARD} flex items-start gap-2`} role="status" data-testid="author-fix-running">
          <Loader2 size={16} className={`mt-1 shrink-0 text-[#a78bfa] ${SPIN}`} aria-hidden="true" />
          <p className={BODY}>{jobLabel(model.jobKind)} You can leave this page; the work continues.</p>
        </div>
      )}

      {jobError && !model.running && <ErrorNotice info={jobError} retryLabel={model.jobError?.code === "JOB_INTERRUPTED" || model.status === "preview_failed" ? "Preview again" : "Check again"} onRetry={model.jobError?.code === "JOB_INTERRUPTED" || model.status === "preview_failed" ? startPreview : () => reverify.mutate({ planId: model.id })} />}
      {actionError && <ErrorNotice info={actionError} onRetry={startPreview} retryLabel="Preview again" />}

      {model.loaded && model.status !== "planning" && model.status !== "preview_failed" && (
        <>
          {model.noChanges && (
            <div className={CARD} data-testid="author-fix-no-changes">
              <h4 className="text-[16px] font-semibold leading-[1.25] text-foreground">No changes needed</h4>
              <p className={`${BODY} mt-1`}>{model.noChanges.reason || "Nothing on this page needs to change for this issue."} Nothing was changed on your site.</p>
            </div>
          )}
          {model.status === "superseded" && <p className={`${CARD} ${BODY}`}>A newer preview replaced this one. Preview the fixes again to see the current plan.</p>}

          <ul className="space-y-4">
            {shown.map((issue) => (
              <IssueCard key={issue.key} issue={issue} outline={model.outline} schema={model.schema} primary={issue.key === primaryKey} busy={busy} onRollback={askRollback} onProfile={() => setShowProfile(true)}
                boxProps={{ onToggle: toggleBox(issue.offer?.userId), busy, error: box.error ? (box.error.fields?.bio || box.error.message) : null }} />
            ))}
          </ul>
          {quiet.length > 0 && <p className={META} data-testid="author-fix-quiet">Also checked: {quiet.map((i) => `${i.label} (${i.display.label.toLowerCase()})`).join(", ")}.</p>}


          {model.canApply && (
            <div className={CARD} data-testid="author-fix-approval">
              <h4 className={`${LABEL} mb-2 flex items-center gap-1`}><ShieldCheck size={16} aria-hidden="true" /> Approve</h4>
              {model.approvalReasons.length > 0 && <p className={`${BODY} mb-2`}>This plan needs your approval because it changes more than 5 headings.</p>}
              <label className="flex min-h-[44px] cursor-pointer items-start gap-2 py-2 text-[14px] leading-[1.5] text-foreground">
                <input id="author-fix-approve" type="checkbox" className="mt-1 size-4 shrink-0 accent-[#7730ed]" checked={approved} onChange={(e) => setApproved(e.target.checked)} disabled={busy} />
                <span>I approve the {model.writableCount} {model.writableCount === 1 ? "fix" : "fixes"} above, exactly as shown, on my WordPress site.</span>
              </label>
              <p className={META}>Nothing has changed yet. If the page changes before you apply, Odito makes a new plan and asks again.</p>
              <button type="button" className={`${PRIMARY} mt-4 w-full`} onClick={submit} disabled={apply.isPending}>
                {slowApply ? <><Loader2 size={16} className={SPIN} aria-hidden="true" /> Applying to WordPress…</> : model.needsApproval ? `Approve and apply ${model.writableCount} ${model.writableCount === 1 ? "fix" : "fixes"}` : `Apply ${model.writableCount} ${model.writableCount === 1 ? "fix" : "fixes"}`}
              </button>
            </div>
          )}

          {(model.canReverify || model.verification?.nextRetryAt || model.canRollbackAll) && (
            <div className={CARD} data-testid="author-fix-verification">
              <h4 className={`${LABEL} mb-1`}>{model.appliedOnly ? "Applied" : "Live check"}</h4>
              {model.appliedOnly && !model.verification?.nextRetryAt && <p className={BODY} data-testid="author-fix-applied-note">The changes are on your live page. Odito does not crawl the page again for this; your next site audit picks the changes up.</p>}
              {model.verification?.nextRetryAt && (
                <p className={BODY} data-testid="author-fix-retry">Odito could not check the page yet ({model.verification.lastError?.message || "the crawl did not finish"}). It checks again automatically at {new Date(model.verification.nextRetryAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} (attempt {model.verification.attempts + 1} of {model.verification.maxRetries + 1}). Your fixes stay on the site meanwhile.</p>
              )}
              {!model.appliedOnly && !model.verification?.nextRetryAt && model.verification?.checkedAt && <p className={BODY}>Last checked {new Date(model.verification.checkedAt).toLocaleString()}.</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {model.canReverify && <button type="button" className={BTN} disabled={busy} onClick={() => reverify.mutate({ planId: model.id })}>{slowReverify ? <><Loader2 size={16} className={SPIN} aria-hidden="true" /> Starting check…</> : model.appliedOnly ? "Run an audit check now (crawls the page)" : "Check again"}</button>}
                {model.canRollbackAll && <button type="button" className={DANGER} disabled={busy} onClick={(e) => askRollbackAll(e.currentTarget)}><RotateCcw size={16} aria-hidden="true" /> Roll back all fixes</button>}
              </div>
            </div>
          )}
        </>
      )}

      {/* Not after a failed preview or with an error showing: the error box carries its own "Preview again". */}
      {model.loaded && model.canPreview && !["planning", "preview_failed"].includes(model.status) && !actionError && !(jobError && !model.running) && (
        <button type="button" className={BTN} onClick={startPreview} disabled={busy} data-testid="author-fix-preview-again">
          {slowPreview ? <><Loader2 size={16} className={SPIN} aria-hidden="true" /> Starting preview…</> : "Preview again"}
        </button>
      )}

      {(showProfile || model.needsProfile) && (
        <div ref={profileRef}>
          <AuthorProfileForm projectId={projectId} taskId={taskId} />
        </div>
      )}

      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(v) => { if (!v) setConfirm(null) }}
        title={confirm?.title || ""}
        description={confirm?.all
          ? "Odito puts back what it changed on this page: schema, author fields and heading levels. Anything someone edited since stays as they left it."
          : "Odito puts back what this fix changed. Anything someone edited since stays as they left it. A fresh crawl then confirms the page."}
        confirmLabel={confirm?.label || "Roll back"}
        confirmTone="danger"
        onConfirm={doRollback}
        busy={rollback.isPending}
        returnFocusRef={returnFocus}
      />
      {rollback.isSuccess && <p className="sr-only" role="status">Rollback done.</p>}
    </section>
  )
})

export default AuthorSchemaFixPanel
